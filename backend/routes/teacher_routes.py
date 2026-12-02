from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from datetime import datetime, date
from models import (
    db, TeacherProfile, TeacherSubjectAssignment, AttendanceSession,
    AttendanceRecord, Quiz, QuizAttempt, Assignment, Submission,
    StudentProfile, ClassModel, Subject
)
from utils import role_required

teacher_bp = Blueprint('teacher', __name__, url_prefix='/api/teacher')

@teacher_bp.route('/dashboard', methods=['GET'])
@role_required('teacher')
def get_teacher_dashboard():
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first_or_404()
    
    # 1. Assigned subjects and classes
    assignments = TeacherSubjectAssignment.query.filter_by(teacher_id=teacher.id).all()
    assigned_classes = [a.to_dict() for a in assignments]
    class_ids = list(set(a.class_id for a in assignments))
    
    # 2. Total students under this teacher's classes
    total_students = StudentProfile.query.filter(StudentProfile.class_id.in_(class_ids)).count() if class_ids else 0
    
    # 3. Today's attendance sessions
    today = date.today()
    today_sessions = AttendanceSession.query.filter_by(teacher_id=teacher.id, lecture_date=today).all()
    today_sessions_data = [s.to_dict() for s in today_sessions]
    
    # 4. Pending submissions requiring evaluation
    teacher_assignments = Assignment.query.filter_by(teacher_id=teacher.id).all()
    assign_ids = [a.id for a in teacher_assignments]
    pending_submissions = Submission.query.filter(
        Submission.assignment_id.in_(assign_ids),
        Submission.status.in_(['submitted', 'late'])
    ).all() if assign_ids else []
    
    # 5. Active & upcoming quizzes
    quizzes = Quiz.query.filter_by(teacher_id=teacher.id).all()
    quiz_summary = [q.to_dict(include_questions=False) for q in quizzes]
    
    # 6. Overall quiz performance statistics
    quiz_ids = [q.id for q in quizzes]
    attempts = QuizAttempt.query.filter(
        QuizAttempt.quiz_id.in_(quiz_ids),
        QuizAttempt.status.in_(['submitted', 'graded'])
    ).all() if quiz_ids else []
    avg_quiz_score = round(sum(a.score for a in attempts) / len(attempts), 1) if attempts else 0.0
    
    # 7. Class-wise attendance breakdown
    class_attendance_summary = []
    for c_id in class_ids:
        c_obj = ClassModel.query.get(c_id)
        if not c_obj:
            continue
        c_sessions = AttendanceSession.query.filter_by(class_id=c_id, teacher_id=teacher.id).all()
        s_ids = [s.id for s in c_sessions]
        tot_records = AttendanceRecord.query.filter(AttendanceRecord.session_id.in_(s_ids)).count() if s_ids else 0
        pres_records = AttendanceRecord.query.filter(AttendanceRecord.session_id.in_(s_ids), AttendanceRecord.status == 'present').count() if s_ids else 0
        rate = round((pres_records / tot_records * 100), 1) if tot_records > 0 else 0
        
        class_attendance_summary.append({
            'class_id': c_id,
            'class_name': c_obj.name,
            'students_count': c_obj.students.count(),
            'total_sessions': len(c_sessions),
            'attendance_rate': rate
        })
        
    return jsonify({
        'teacher_profile': teacher.to_dict(),
        'assigned_classes': assigned_classes,
        'total_students': total_students,
        'today_sessions': today_sessions_data,
        'pending_evaluations_count': len(pending_submissions),
        'pending_submissions': [s.to_dict() for s in pending_submissions[:5]],
        'quizzes': quiz_summary[:5],
        'total_quizzes': len(quizzes),
        'total_assignments': len(teacher_assignments),
        'average_quiz_score': avg_quiz_score,
        'class_attendance_summary': class_attendance_summary
    }), 200


@teacher_bp.route('/assigned-classes', methods=['GET'])
@role_required('teacher')
def get_my_assigned_classes():
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first_or_404()
    assignments = TeacherSubjectAssignment.query.filter_by(teacher_id=teacher.id).all()
    return jsonify([a.to_dict() for a in assignments]), 200
