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


def _get_teacher_allocations(teacher):
    """Return explicit TeacherSubjectAssignment rows, or fallback class-subject options for newly registered teachers."""
    assignments = TeacherSubjectAssignment.query.filter_by(teacher_id=teacher.id).all()
    if assignments:
        return [a.to_dict() for a in assignments]

    all_classes = ClassModel.query.order_by(ClassModel.semester.asc(), ClassModel.name.asc()).all()
    all_subjects = Subject.query.order_by(Subject.semester.asc(), Subject.name.asc()).all()
    existing_templates = TeacherSubjectAssignment.query.all()

    pairs = []
    seen_pairs = set()

    # Include class-subject combinations already configured in the institute
    for tmpl in existing_templates:
        key = (tmpl.class_id, tmpl.subject_id)
        if key not in seen_pairs and tmpl.class_obj and tmpl.subject:
            seen_pairs.add(key)
            pairs.append((tmpl.class_obj, tmpl.subject))

    # Ensure every class has its department/semester subjects available
    for cls in all_classes:
        matched_subs = [
            s for s in all_subjects
            if s.department_id == cls.department_id and (not cls.semester or s.semester == cls.semester)
        ]
        if not matched_subs:
            matched_subs = [s for s in all_subjects if s.department_id == cls.department_id] or all_subjects

        for sub in matched_subs:
            key = (cls.id, sub.id)
            if key not in seen_pairs:
                seen_pairs.add(key)
                pairs.append((cls, sub))

    teacher_name = teacher.user.full_name if teacher.user else None
    results = []
    for cls, sub in pairs:
        year_code, year_label = cls.get_year_info()
        results.append({
            'id': f'default-{cls.id}-{sub.id}',
            'teacher_id': teacher.id,
            'teacher_name': teacher_name,
            'subject_id': sub.id,
            'subject_name': sub.name,
            'subject_code': sub.code,
            'class_id': cls.id,
            'class_name': cls.name,
            'year_code': year_code,
            'year_label': year_label,
            'academic_year': cls.academic_year or '2025-2026',
            'is_default': True
        })

    return results


@teacher_bp.route('/dashboard', methods=['GET'])
@role_required('teacher')
def get_teacher_dashboard():
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first_or_404()
    
    # 1. Assigned subjects and classes (falls back to campus classes/subjects if not yet explicitly allocated)
    assigned_classes = _get_teacher_allocations(teacher)
    class_ids = list(set(a['class_id'] for a in assigned_classes if a.get('class_id')))
    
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
    return jsonify(_get_teacher_allocations(teacher)), 200
