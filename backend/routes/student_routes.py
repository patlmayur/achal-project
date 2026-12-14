from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from datetime import datetime, timezone
from models import (
    db, StudentProfile, AttendanceSession, AttendanceRecord,
    Quiz, QuizAttempt, Assignment, Submission, Notification, User, Subject,
    FeeStructure
)
from utils import role_required

student_bp = Blueprint('student', __name__, url_prefix='/api/student')

@student_bp.route('/dashboard', methods=['GET'])
@role_required('student')
def get_student_dashboard():
    user_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404
        
    class_id = student.class_id
    
    # 1. Attendance stats
    records = AttendanceRecord.query.filter_by(student_id=student.id).all()
    total_lectures = len(records)
    attended_lectures = sum(1 for r in records if r.status == 'present')
    attendance_pct = round((attended_lectures / total_lectures * 100), 1) if total_lectures > 0 else 100.0
    
    # Subject-wise attendance calculation
    subject_attendance = {}
    for r in records:
        sub = r.session.subject
        if not sub:
            continue
        if sub.id not in subject_attendance:
            subject_attendance[sub.id] = {
                'subject_id': sub.id,
                'name': sub.name,
                'code': sub.code,
                'total': 0,
                'attended': 0
            }
        subject_attendance[sub.id]['total'] += 1
        if r.status == 'present':
            subject_attendance[sub.id]['attended'] += 1
            
    subject_attendance_list = []
    for s in subject_attendance.values():
        pct = round((s['attended'] / s['total'] * 100), 1) if s['total'] > 0 else 0
        subject_attendance_list.append({
            'subject_name': s['name'],
            'code': s['code'],
            'percentage': pct,
            'attended': s['attended'],
            'total': s['total'],
            'is_low': pct < 75.0
        })
        
    # 2. Upcoming & Published Quizzes for student's class
    now = datetime.now(timezone.utc)
    all_quizzes = (
        Quiz.query.filter_by(class_id=class_id, is_published=True)
        .order_by(Quiz.id.desc())
        .all()
        if class_id else []
    )
    upcoming_quizzes = []
    bulletin_quizzes = []
    for q in all_quizzes:
        attempt = QuizAttempt.query.filter(
            QuizAttempt.quiz_id == q.id,
            QuizAttempt.student_id == student.id,
            QuizAttempt.status.in_(['submitted', 'graded'])
        ).first()
        dead = q.deadline
        if dead.tzinfo is None:
            dead = dead.replace(tzinfo=timezone.utc)
        is_expired = dead <= now
        quiz_item = {
            'id': q.id,
            'title': q.title,
            'description': q.description,
            'subject_name': q.subject.name if q.subject else '',
            'teacher_name': q.teacher.user.full_name if q.teacher and q.teacher.user else 'Faculty Instructor',
            'deadline': dead.isoformat(),
            'start_time': q.start_time.replace(tzinfo=timezone.utc).isoformat() if q.start_time and q.start_time.tzinfo is None else (q.start_time.isoformat() if q.start_time else None),
            'duration_minutes': q.duration_minutes,
            'total_marks': q.total_marks,
            'question_count': len(q.questions),
            'has_attempted': attempt is not None,
            'my_score': attempt.score if attempt else None,
            'is_expired': is_expired,
            'created_at': q.created_at.strftime('%b %d, %Y %I:%M %p') if q.created_at else ''
        }
        bulletin_quizzes.append(quiz_item)
        if not attempt and not is_expired:
            upcoming_quizzes.append(quiz_item)
            
    # 3. Active Assignments and Experiments
    assignments = Assignment.query.filter_by(class_id=class_id, is_published=True, is_archived=False).all() if class_id else []
    pending_work = []
    for a in assignments:
        sub = Submission.query.filter_by(assignment_id=a.id, student_id=student.id).first()
        status = sub.status if sub else 'pending'
        show_marks = True if a.show_marks_to_student is None else bool(a.show_marks_to_student)
        show_remark = True if a.show_remark_to_student is None else bool(a.show_remark_to_student)
        pending_work.append({
            'id': a.id,
            'title': a.title,
            'type': a.type,
            'subject_name': a.subject.name if a.subject else '',
            'teacher_name': a.teacher.user.full_name if a.teacher and a.teacher.user else 'Faculty Instructor',
            'attachments': [att.to_dict() for att in a.attachments],
            'created_at': a.created_at.strftime('%b %d, %Y %I:%M %p') if a.created_at else '',
            'submission_start': a.submission_start.replace(tzinfo=timezone.utc).isoformat() if a.submission_start and a.submission_start.tzinfo is None else (a.submission_start.isoformat() if a.submission_start else None),
            'due_date': a.due_date.isoformat(),
            'max_marks': a.max_marks,
            'status': status,
            'marks_obtained': sub.marks_obtained if (sub and show_marks) else None,
            'feedback': sub.feedback if (sub and show_remark) else None
        })
        
    # 4. Recent Quiz Results
    recent_attempts = QuizAttempt.query.filter(
        QuizAttempt.student_id == student.id,
        QuizAttempt.status.in_(['submitted', 'graded'])
    ).order_by(QuizAttempt.id.desc()).limit(5).all()
    results_data = [a.to_dict() for a in recent_attempts]
    
    # 5. Performance Trend over Time (for Recharts)
    performance_trends = []
    for att in reversed(recent_attempts):
        performance_trends.append({
            'title': att.quiz.title[:15] if att.quiz else 'Quiz',
            'score': att.score,
            'total': att.total_marks,
            'percentage': round((att.score / att.total_marks * 100), 1) if att.total_marks else 0
        })
        
    # 6. Unread Notifications Count
    unread_notifs = Notification.query.filter_by(user_id=user_id, is_read=False).count()
    
    return jsonify({
        'profile': student.to_dict(),
        'attendance': {
            'overall_percentage': attendance_pct,
            'total_lectures': total_lectures,
            'attended_lectures': attended_lectures,
            'is_low': attendance_pct < 75.0,
            'by_subject': subject_attendance_list
        },
        'upcoming_quizzes': upcoming_quizzes[:5],
        'bulletin_quizzes': bulletin_quizzes[:6],
        'pending_work': pending_work[:6],
        'recent_results': results_data,
        'performance_trends': performance_trends,
        'unread_notifications_count': unread_notifs
    }), 200


@student_bp.route('/analytics', methods=['GET'])
@role_required('student')
def get_student_analytics():
    user_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404
        
    # All quiz scores
    attempts = QuizAttempt.query.filter_by(student_id=student.id).all()
    quiz_charts = []
    subject_marks = {}
    
    for att in attempts:
        pct = round((att.score / att.total_marks * 100), 1) if att.total_marks > 0 else 0
        sub_name = att.quiz.subject.name if att.quiz and att.quiz.subject else 'General'
        
        quiz_charts.append({
            'quiz_name': att.quiz.title if att.quiz else 'Quiz',
            'subject': sub_name,
            'score': att.score,
            'max': att.total_marks,
            'percentage': pct,
            'date': att.submit_time.strftime('%Y-%m-%d') if att.submit_time else ''
        })
        
        if sub_name not in subject_marks:
            subject_marks[sub_name] = {'total_pct': 0, 'count': 0}
        subject_marks[sub_name]['total_pct'] += pct
        subject_marks[sub_name]['count'] += 1
        
    subject_averages = []
    for sub, data in subject_marks.items():
        avg = round(data['total_pct'] / data['count'], 1)
        subject_averages.append({
            'subject': sub,
            'average_percentage': avg
        })
        
    # Assignment & Experiment stats
    submissions = Submission.query.filter_by(student_id=student.id).all()
    graded_count = sum(1 for s in submissions if s.status == 'graded')
    submitted_count = sum(1 for s in submissions if s.status in ['submitted', 'late'])
    
    return jsonify({
        'quiz_scores': quiz_charts,
        'subject_averages': subject_averages,
        'submissions_summary': {
            'total_submitted': len(submissions),
            'graded': graded_count,
            'pending_review': submitted_count
        }
    }), 200


ALLOWED_IMAGE_EXTENSIONS = {'.png', '.jpg', '.jpeg', '.webp'}

def is_allowed_image(filename):
    _, ext = os.path.splitext(filename.lower())
    return ext in ALLOWED_IMAGE_EXTENSIONS


@student_bp.route('/upload-photo', methods=['POST'])
@role_required('student')
def upload_profile_photo():
    import uuid, os, base64
    from werkzeug.utils import secure_filename
    from flask import current_app

    user_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    target_dir = os.path.join(current_app.config['UPLOAD_FOLDER'], 'profile_pictures')
    os.makedirs(target_dir, exist_ok=True)

    filename = None

    # Option A: Multipart File Upload
    if 'photo' in request.files:
        file = request.files['photo']
        if file.filename:
            _, ext = os.path.splitext(file.filename.lower())
            if ext not in ALLOWED_IMAGE_EXTENSIONS:
                return jsonify({'error': f'Invalid image format. Allowed: {", ".join(ALLOWED_IMAGE_EXTENSIONS)}'}), 400
            
            filename = f"student_{student.id}_photo_{uuid.uuid4().hex[:8]}{ext}"
            file_path = os.path.join(target_dir, filename)
            file.save(file_path)

    # Option B: Base64 Data URL (e.g., from camera or canvas)
    elif request.is_json and 'image' in (request.get_json() or {}):
        data = request.get_json()
        image_data = data.get('image', '')
        if ',' in image_data:
            header, encoded = image_data.split(',', 1)
            ext = '.png'
            if 'jpeg' in header or 'jpg' in header:
                ext = '.jpg'
            elif 'webp' in header:
                ext = '.webp'
            try:
                raw_bytes = base64.b64decode(encoded)
                filename = f"student_{student.id}_photo_{uuid.uuid4().hex[:8]}{ext}"
                file_path = os.path.join(target_dir, filename)
                with open(file_path, 'wb') as f:
                    f.write(raw_bytes)
            except Exception as e:
                return jsonify({'error': f'Failed to process image data: {str(e)}'}), 400

    if not filename:
        return jsonify({'error': 'No photo file or image data provided'}), 400

    # Save relative URL
    student.photo_url = f"/api/student/files/photo/{filename}"
    student.calculate_completion()
    db.session.commit()

    return jsonify({
        'message': 'Profile photo uploaded successfully',
        'photo_url': student.photo_url,
        'user': user.to_dict()
    }), 200


@student_bp.route('/upload-signature', methods=['POST'])
@role_required('student')
def upload_signature():
    import uuid, os, base64
    from werkzeug.utils import secure_filename
    from flask import current_app

    user_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    target_dir = os.path.join(current_app.config['UPLOAD_FOLDER'], 'student_signatures')
    os.makedirs(target_dir, exist_ok=True)

    filename = None

    # Option A: Multipart File Upload
    if 'signature' in request.files:
        file = request.files['signature']
        if file.filename:
            _, ext = os.path.splitext(file.filename.lower())
            if ext not in ALLOWED_IMAGE_EXTENSIONS:
                return jsonify({'error': f'Invalid image format. Allowed: {", ".join(ALLOWED_IMAGE_EXTENSIONS)}'}), 400
            
            filename = f"student_{student.id}_sig_{uuid.uuid4().hex[:8]}{ext}"
            file_path = os.path.join(target_dir, filename)
            file.save(file_path)

    # Option B: Base64 Data URL (e.g. from signature canvas pad)
    elif request.is_json and 'signature' in (request.get_json() or {}):
        data = request.get_json()
        sig_data = data.get('signature', '')
        if ',' in sig_data:
            header, encoded = sig_data.split(',', 1)
            ext = '.png'
            if 'jpeg' in header or 'jpg' in header:
                ext = '.jpg'
            try:
                raw_bytes = base64.b64decode(encoded)
                filename = f"student_{student.id}_sig_{uuid.uuid4().hex[:8]}{ext}"
                file_path = os.path.join(target_dir, filename)
                with open(file_path, 'wb') as f:
                    f.write(raw_bytes)
            except Exception as e:
                return jsonify({'error': f'Failed to process signature: {str(e)}'}), 400

    if not filename:
        return jsonify({'error': 'No signature file or drawn signature data provided'}), 400

    # Save relative URL
    student.signature_url = f"/api/student/files/signature/{filename}"
    student.calculate_completion()
    db.session.commit()

    return jsonify({
        'message': 'Student signature uploaded successfully',
        'signature_url': student.signature_url,
        'user': user.to_dict()
    }), 200


@student_bp.route('/remove-photo', methods=['DELETE'])
@role_required('student')
def remove_profile_photo():
    user_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    student.photo_url = None
    student.calculate_completion()
    db.session.commit()

    return jsonify({
        'message': 'Profile photo removed successfully',
        'user': user.to_dict()
    }), 200


@student_bp.route('/remove-signature', methods=['DELETE'])
@role_required('student')
def remove_signature():
    user_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    student.signature_url = None
    student.calculate_completion()
    db.session.commit()

    return jsonify({
        'message': 'Digital signature removed successfully',
        'user': user.to_dict()
    }), 200


@student_bp.route('/files/<file_type>/<filename>', methods=['GET'])
def get_student_file(file_type, filename):
    import os
    from flask import send_file, current_app
    from werkzeug.utils import secure_filename

    safe_name = secure_filename(filename)
    if file_type == 'photo':
        folder = os.path.join(current_app.config['UPLOAD_FOLDER'], 'profile_pictures')
    elif file_type == 'signature':
        folder = os.path.join(current_app.config['UPLOAD_FOLDER'], 'student_signatures')
    else:
        return jsonify({'error': 'Invalid file category'}), 400

    full_path = os.path.join(folder, safe_name)
    if not os.path.exists(full_path):
        return jsonify({'error': 'File not found'}), 404

    # Determine mimetype
    _, ext = os.path.splitext(safe_name.lower())
    mimetypes = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml'
    }
    mimetype = mimetypes.get(ext, 'application/octet-stream')
    return send_file(full_path, mimetype=mimetype)


@student_bp.route('/fees', methods=['GET'])
@role_required('student')
def get_student_fees():
    user_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404
        
    query = FeeStructure.query.filter_by(is_active=True)
    if student.department_id:
        query = query.filter((FeeStructure.department_id == student.department_id) | (FeeStructure.department_id.is_(None)))
        
    structures = query.order_by(FeeStructure.id.desc()).all()
    return jsonify({
        'student': {
            'full_name': user.full_name,
            'roll_number': student.roll_number,
            'prn': student.prn,
            'department_name': student.department.name if student.department else 'General Department',
            'academic_year': student.academic_year,
            'semester': student.semester,
            'division': student.division
        },
        'fee_structures': [f.to_dict() for f in structures]
    }), 200


