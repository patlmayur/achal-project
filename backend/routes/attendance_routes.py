from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from datetime import datetime, date
from models import (
    db, AttendanceSession, AttendanceRecord, StudentProfile,
    TeacherProfile, Subject, ClassModel, User
)
from utils import role_required, log_audit, create_notification

attendance_bp = Blueprint('attendance', __name__, url_prefix='/api/attendance')

@attendance_bp.route('/sessions', methods=['GET'])
@role_required('teacher', 'admin')
def get_sessions():
    teacher_id = request.args.get('teacher_id')
    class_id = request.args.get('class_id')
    subject_id = request.args.get('subject_id')
    
    query = AttendanceSession.query
    if teacher_id:
        query = query.filter_by(teacher_id=teacher_id)
    if class_id:
        query = query.filter_by(class_id=class_id)
    if subject_id:
        query = query.filter_by(subject_id=subject_id)
        
    sessions = query.order_by(AttendanceSession.lecture_date.desc(), AttendanceSession.id.desc()).all()
    return jsonify([s.to_dict() for s in sessions]), 200


@attendance_bp.route('/sessions', methods=['POST'])
@role_required('teacher')
def create_session_and_mark():
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
    if not teacher:
        return jsonify({'error': 'Teacher profile not found'}), 404
        
    data = request.get_json() or {}
    subject_id = data.get('subject_id')
    class_id = data.get('class_id')
    lecture_date_str = data.get('lecture_date')
    session_type = data.get('session_type', 'Theory')
    start_time = data.get('start_time', '09:00')
    end_time = data.get('end_time', '10:00')
    topic = data.get('topic', '')
    records_data = data.get('records', []) # list of {student_id, status, remarks}
    
    if not subject_id or not class_id or not lecture_date_str:
        return jsonify({'error': 'Subject, Class, and Lecture Date are required'}), 400
        
    try:
        lecture_date = datetime.strptime(lecture_date_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'error': 'Invalid date format. Expected YYYY-MM-DD'}), 400
        
    # Create the session
    session = AttendanceSession(
        subject_id=subject_id,
        class_id=class_id,
        teacher_id=teacher.id,
        lecture_date=lecture_date,
        start_time=start_time,
        end_time=end_time,
        session_type=session_type,
        topic=topic
    )
    db.session.add(session)
    db.session.flush()
    
    # Save student attendance records
    low_attendance_students = []
    
    for r in records_data:
        student_id = r.get('student_id')
        status = r.get('status', 'present').lower()
        if status not in ['present', 'absent', 'leave']:
            status = 'present'
            
        record = AttendanceRecord(
            session_id=session.id,
            student_id=student_id,
            status=status,
            remarks=r.get('remarks', '')
        )
        db.session.add(record)
        
        # Check student low attendance check
        if status == 'absent':
            low_attendance_students.append(student_id)
            
    db.session.commit()
    log_audit(user_id, 'MARK_ATTENDANCE', 'attendance_session', session.id, f"Marked attendance for {len(records_data)} students in Subject #{subject_id}")
    
    # Check attendance percentage for absentees to notify if < 75%
    for sid in low_attendance_students:
        stu = StudentProfile.query.get(sid)
        if stu and stu.user:
            # calculate subject attendance
            stu_records = AttendanceRecord.query.join(AttendanceSession).filter(
                AttendanceRecord.student_id == sid,
                AttendanceSession.subject_id == subject_id
            ).all()
            tot = len(stu_records)
            pres = sum(1 for rec in stu_records if rec.status == 'present')
            pct = (pres / tot * 100) if tot > 0 else 100
            if pct < 75.0:
                sub = Subject.query.get(subject_id)
                sub_name = sub.name if sub else 'Subject'
                create_notification(
                    stu.user_id,
                    "Low Attendance Alert",
                    f"Warning: Your attendance in {sub_name} has fallen to {pct:.1f}% (below the 75% minimum threshold).",
                    type="warning",
                    link="/student/attendance"
                )
                
    return jsonify({
        'message': 'Attendance marked successfully',
        'session': session.to_dict()
    }), 201


@attendance_bp.route('/sessions/<int:session_id>/records', methods=['GET'])
@role_required('teacher', 'admin')
def get_session_records(session_id):
    session = AttendanceSession.query.get_or_404(session_id)
    records = AttendanceRecord.query.filter_by(session_id=session_id).all()
    return jsonify({
        'session': session.to_dict(),
        'records': [r.to_dict() for r in records]
    }), 200


@attendance_bp.route('/records/<int:record_id>', methods=['PATCH'])
@role_required('teacher', 'admin')
def update_attendance_record(record_id):
    user_id = int(get_jwt_identity())
    record = AttendanceRecord.query.get_or_404(record_id)
    data = request.get_json() or {}
    new_status = data.get('status')
    
    if new_status and new_status in ['present', 'absent', 'leave']:
        old_status = record.status
        record.status = new_status
        record.remarks = data.get('remarks', record.remarks)
        db.session.commit()
        log_audit(
            user_id,
            'UPDATE_ATTENDANCE',
            'attendance_record',
            record.id,
            f"Changed student {record.student_id} from {old_status} to {new_status}"
        )
        return jsonify({'message': 'Record updated', 'record': record.to_dict()}), 200
        
    return jsonify({'error': 'Invalid status'}), 400


# ----------------- Student Attendance View ----------------- #
@attendance_bp.route('/student/my-attendance', methods=['GET'])
@role_required('student')
def get_student_attendance():
    user_id = int(get_jwt_identity())
    student = StudentProfile.query.filter_by(user_id=user_id).first()
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404
        
    # Fetch all records for this student
    records = AttendanceRecord.query.filter_by(student_id=student.id).join(AttendanceSession).order_by(AttendanceSession.lecture_date.desc()).all()
    
    # Calculate subject-wise breakdown
    subject_map = {}
    total_lectures = len(records)
    total_present = 0
    total_absent = 0
    total_leave = 0
    
    history = []
    for r in records:
        session = r.session
        sub_id = session.subject_id
        sub_name = session.subject.name if session.subject else 'General'
        sub_code = session.subject.code if session.subject else ''
        
        if sub_id not in subject_map:
            subject_map[sub_id] = {
                'subject_id': sub_id,
                'subject_name': sub_name,
                'subject_code': sub_code,
                'total': 0,
                'present': 0,
                'absent': 0,
                'leave': 0
            }
            
        subject_map[sub_id]['total'] += 1
        if r.status == 'present':
            subject_map[sub_id]['present'] += 1
            total_present += 1
        elif r.status == 'absent':
            subject_map[sub_id]['absent'] += 1
            total_absent += 1
        elif r.status == 'leave':
            subject_map[sub_id]['leave'] += 1
            total_leave += 1
            
        history.append({
            'id': r.id,
            'subject_name': sub_name,
            'subject_code': sub_code,
            'lecture_date': session.lecture_date.strftime('%Y-%m-%d') if session.lecture_date else '',
            'session_type': session.session_type,
            'topic': session.topic,
            'status': r.status,
            'remarks': r.remarks
        })
        
    # Calculate percentages for subjects
    subject_summary = []
    for sub in subject_map.values():
        pct = round((sub['present'] / sub['total'] * 100), 1) if sub['total'] > 0 else 0
        sub['percentage'] = pct
        sub['is_low'] = pct < 75.0
        subject_summary.append(sub)
        
    overall_percentage = round((total_present / total_lectures * 100), 1) if total_lectures > 0 else 0.0
    
    return jsonify({
        'overall': {
            'total_lectures': total_lectures,
            'present': total_present,
            'absent': total_absent,
            'leave': total_leave,
            'percentage': overall_percentage,
            'is_low': overall_percentage < 75.0
        },
        'subject_summary': subject_summary,
        'history': history
    }), 200


@attendance_bp.route('/class/<int:class_id>/students', methods=['GET'])
@role_required('teacher', 'admin')
def get_class_students_for_attendance(class_id):
    students = StudentProfile.query.filter_by(class_id=class_id).all()
    res = []
    for s in students:
        res.append({
            'student_id': s.id,
            'roll_number': s.roll_number,
            'full_name': s.user.full_name if s.user else 'Unknown',
            'email': s.user.email if s.user else '',
            'division': s.division
        })
    res.sort(key=lambda x: x['roll_number'])
    return jsonify(res), 200
