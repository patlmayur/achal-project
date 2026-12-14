from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from datetime import datetime, timezone, timedelta
from models import (
    db, Quiz, QuizQuestion, QuizOption, QuizAttempt, QuizAnswer,
    TeacherProfile, StudentProfile, ClassModel, Subject, User
)
from utils import role_required, log_audit, create_notification, get_utc_now

quiz_bp = Blueprint('quiz', __name__, url_prefix='/api/quizzes')

@quiz_bp.route('', methods=['GET'])
@role_required('teacher', 'student', 'admin')
def get_quizzes():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    class_id = request.args.get('class_id')
    subject_id = request.args.get('subject_id')
    
    query = Quiz.query
    
    if user.role == 'student':
        stu = user.student_profile
        if not stu or not stu.class_id:
            return jsonify([]), 200
        query = query.filter_by(class_id=stu.class_id, is_published=True)
    elif user.role == 'teacher':
        t = user.teacher_profile
        if t:
            query = query.filter_by(teacher_id=t.id)
            
    if class_id:
        query = query.filter_by(class_id=class_id)
    if subject_id:
        query = query.filter_by(subject_id=subject_id)
        
    quizzes = query.order_by(Quiz.id.desc()).all()
    
    result = []
    for q in quizzes:
        q_dict = q.to_dict(include_questions=False)
        if user.role == 'student':
            stu = user.student_profile
            attempt = QuizAttempt.query.filter_by(quiz_id=q.id, student_id=stu.id).first() if stu else None
            completed = attempt is not None and attempt.status in ('submitted', 'graded')
            q_dict['has_attempted'] = completed
            q_dict['attempt_id'] = attempt.id if completed else None
            q_dict['my_score'] = attempt.score if completed else None
        result.append(q_dict)
        
    return jsonify(result), 200


@quiz_bp.route('/<int:quiz_id>', methods=['GET'])
@role_required('teacher', 'student', 'admin')
def get_quiz_detail(quiz_id):
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    quiz = Quiz.query.get_or_404(quiz_id)
    
    # Teachers and admins see correct answers
    is_teacher_or_admin = user.role in ['teacher', 'admin']
    
    quiz_data = quiz.to_dict(include_questions=False)
    questions_data = []
    
    for q in quiz.questions:
        q_info = {
            'id': q.id,
            'quiz_id': q.quiz_id,
            'question_text': q.question_text,
            'question_type': q.question_type,
            'marks': q.marks,
            'order_num': q.order_num,
            'options': [opt.to_dict(include_answer=is_teacher_or_admin) for opt in q.options]
        }
        questions_data.append(q_info)
        
    quiz_data['questions'] = questions_data
    return jsonify(quiz_data), 200


@quiz_bp.route('', methods=['POST'])
@role_required('teacher')
def create_quiz():
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
    if not teacher:
        return jsonify({'error': 'Teacher profile not found'}), 404
        
    data = request.get_json() or {}
    title = data.get('title', '').strip()
    subject_id = data.get('subject_id')
    class_id = data.get('class_id')
    duration = data.get('duration_minutes', 30)
    start_time_str = data.get('start_time')
    deadline_str = data.get('deadline')
    questions = data.get('questions', [])
    
    if not title or not subject_id or not class_id or not deadline_str:
        return jsonify({'error': 'Title, Subject, Class, and Deadline are required'}), 400
        
    try:
        deadline = datetime.fromisoformat(deadline_str.replace('Z', '+00:00'))
    except Exception:
        return jsonify({'error': 'Invalid ISO deadline format'}), 400

    start_time = None
    if start_time_str and str(start_time_str).strip():
        try:
            start_time = datetime.fromisoformat(str(start_time_str).replace('Z', '+00:00'))
        except Exception:
            return jsonify({'error': 'Invalid ISO start time format'}), 400
        if start_time >= deadline:
            return jsonify({'error': 'Quiz start date/time must be earlier than the deadline'}), 400
        
    total_marks = sum(int(q.get('marks', 1)) for q in questions)
    
    quiz = Quiz(
        title=title,
        description=data.get('description', ''),
        subject_id=subject_id,
        class_id=class_id,
        teacher_id=teacher.id,
        duration_minutes=duration,
        total_marks=total_marks,
        start_time=start_time,
        deadline=deadline,
        is_published=data.get('is_published', True),
        show_answers=data.get('show_answers', True)
    )
    db.session.add(quiz)
    db.session.flush()
    
    # Add questions and options
    for i, q in enumerate(questions):
        qq = QuizQuestion(
            quiz_id=quiz.id,
            question_text=q.get('question_text'),
            question_type=q.get('question_type', 'mcq'),
            marks=q.get('marks', 1),
            order_num=i + 1
        )
        db.session.add(qq)
        db.session.flush()
        
        for j, opt in enumerate(q.get('options', [])):
            qo = QuizOption(
                question_id=qq.id,
                option_text=opt.get('option_text'),
                is_correct=opt.get('is_correct', False),
                order_num=j + 1
            )
            db.session.add(qo)
            
    db.session.commit()
    log_audit(user_id, 'CREATE_QUIZ', 'quiz', quiz.id, f"Created quiz: {title} with {len(questions)} questions")
    
    # Notify enrolled students
    if quiz.is_published:
        students = StudentProfile.query.filter_by(class_id=class_id).all()
        for s in students:
            create_notification(
                s.user_id,
                "New Quiz Available",
                f"Teacher has published '{title}'. Please attempt before {deadline.strftime('%Y-%m-%d %H:%M')}.",
                type="quiz",
                link="/student/quizzes"
            )
            
    return jsonify(quiz.to_dict(include_questions=True)), 201


@quiz_bp.route('/<int:quiz_id>', methods=['PUT'])
@role_required('teacher', 'admin')
def update_quiz(quiz_id):
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    quiz = Quiz.query.get_or_404(quiz_id)

    if user.role == 'teacher':
        teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
        if not teacher or quiz.teacher_id != teacher.id:
            return jsonify({'error': 'You can only edit quizzes created by your account'}), 403

    data = request.get_json() or {}
    if 'title' in data and str(data['title']).strip():
        quiz.title = str(data['title']).strip()
    if 'description' in data:
        quiz.description = str(data['description'])
    if 'duration_minutes' in data and data['duration_minutes'] is not None:
        try:
            dur = int(data['duration_minutes'])
            if dur > 0:
                quiz.duration_minutes = dur
        except (TypeError, ValueError):
            return jsonify({'error': 'Invalid duration value'}), 400
    if 'deadline' in data and data['deadline']:
        try:
            quiz.deadline = datetime.fromisoformat(str(data['deadline']).replace('Z', '+00:00'))
        except Exception:
            return jsonify({'error': 'Invalid ISO deadline format'}), 400
    if 'start_time' in data:
        raw_st = data['start_time']
        if raw_st is None or str(raw_st).strip() == '':
            quiz.start_time = None
        else:
            try:
                parsed_st = datetime.fromisoformat(str(raw_st).replace('Z', '+00:00'))
                dead_cmp = quiz.deadline
                if dead_cmp and dead_cmp.tzinfo is None:
                    dead_cmp = dead_cmp.replace(tzinfo=timezone.utc)
                if parsed_st.tzinfo is None:
                    parsed_st = parsed_st.replace(tzinfo=timezone.utc)
                if dead_cmp and parsed_st >= dead_cmp:
                    return jsonify({'error': 'Quiz start date/time must be earlier than the deadline'}), 400
                quiz.start_time = parsed_st
            except Exception:
                return jsonify({'error': 'Invalid ISO start time format'}), 400
    if 'is_published' in data:
        quiz.is_published = bool(data['is_published'])

    db.session.commit()
    log_audit(user_id, 'UPDATE_QUIZ', 'quiz', quiz.id, f"Updated quiz #{quiz.id}: deadline={quiz.deadline}")
    return jsonify({'message': 'Quiz updated successfully', 'quiz': quiz.to_dict(include_questions=False)}), 200


@quiz_bp.route('/<int:quiz_id>', methods=['DELETE'])
@role_required('teacher', 'admin')
def delete_quiz(quiz_id):
    """Allow teacher or admin to delete a posted quiz and its attempts."""
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    quiz = Quiz.query.get_or_404(quiz_id)

    if user.role == 'teacher':
        teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
        if not teacher or quiz.teacher_id != teacher.id:
            return jsonify({'error': 'You can only delete quizzes created by your account'}), 403

    title = quiz.title
    db.session.delete(quiz)
    db.session.commit()
    log_audit(user_id, 'DELETE_QUIZ', 'quiz', quiz_id, f"Deleted quiz '{title}' (#{quiz_id})")
    return jsonify({'message': 'Quiz deleted successfully'}), 200


@quiz_bp.route('/<int:quiz_id>/start', methods=['POST'])
@role_required('student')
def start_quiz_attempt(quiz_id):
    user_id = int(get_jwt_identity())
    student = StudentProfile.query.filter_by(user_id=user_id).first()
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    quiz = Quiz.query.get_or_404(quiz_id)
    if quiz.class_id != student.class_id:
        return jsonify({'error': 'This quiz is not assigned to your class'}), 403

    existing = QuizAttempt.query.filter_by(quiz_id=quiz.id, student_id=student.id).first()
    if existing and existing.status in ('submitted', 'graded'):
        return jsonify({'error': 'You have already submitted this quiz'}), 400

    now = datetime.now(timezone.utc)
    if quiz.start_time:
        q_start = quiz.start_time
        if q_start.tzinfo is None:
            q_start = q_start.replace(tzinfo=timezone.utc)
        if now < q_start:
            return jsonify({'error': f"Quiz opens on {q_start.strftime('%Y-%m-%d %H:%M UTC')}"}), 400

    quiz_deadline = quiz.deadline
    if quiz_deadline.tzinfo is None:
        quiz_deadline = quiz_deadline.replace(tzinfo=timezone.utc)

    data = request.get_json(silent=True) or {}
    camera_verified = bool(data.get('camera_verified', False))

    if existing and existing.status == 'in_progress':
        if camera_verified and not existing.camera_verified:
            existing.camera_verified = True
            db.session.commit()
        start_dt = existing.start_time
        if start_dt.tzinfo is None:
            start_dt = start_dt.replace(tzinfo=timezone.utc)
        elapsed = (now - start_dt).total_seconds()
        remaining = max(0, int(quiz.duration_minutes * 60 - elapsed))
        return jsonify({'attempt': existing.to_dict(), 'remaining_seconds': remaining}), 200

    if now > quiz_deadline:
        return jsonify({'error': 'Quiz deadline has passed. Submissions are closed.'}), 400

    attempt = QuizAttempt(
        quiz_id=quiz.id,
        student_id=student.id,
        start_time=now,
        total_marks=quiz.total_marks,
        status='in_progress',
        camera_verified=camera_verified
    )
    db.session.add(attempt)
    db.session.commit()
    return jsonify({'attempt': attempt.to_dict(), 'remaining_seconds': quiz.duration_minutes * 60}), 201


@quiz_bp.route('/<int:quiz_id>/proctoring-event', methods=['POST'])
@role_required('student')
def record_proctoring_event(quiz_id):
    """Record live biometric camera / movement / action proctoring warnings during an active quiz."""
    import json

    user_id = int(get_jwt_identity())
    student = StudentProfile.query.filter_by(user_id=user_id).first()
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    quiz = Quiz.query.get_or_404(quiz_id)
    if quiz.class_id != student.class_id:
        return jsonify({'error': 'This quiz is not assigned to your class'}), 403

    attempt = QuizAttempt.query.filter_by(quiz_id=quiz.id, student_id=student.id).first()
    if not attempt:
        attempt = QuizAttempt(
            quiz_id=quiz.id,
            student_id=student.id,
            start_time=get_utc_now(),
            total_marks=quiz.total_marks,
            status='in_progress'
        )
        db.session.add(attempt)
        db.session.flush()

    data = request.get_json() or {}
    event_type = (data.get('event_type') or 'warning').strip()[:60]
    label = (data.get('label') or 'Proctoring warning detected').strip()[:200]
    severity = (data.get('severity') or 'warning').strip().lower()
    if severity not in ('info', 'warning', 'critical'):
        severity = 'warning'

    if data.get('camera_verified') is True:
        attempt.camera_verified = True

    logs = attempt.get_proctoring_logs_list()
    entry = {
        'event_type': event_type,
        'label': label,
        'severity': severity,
        'details': (data.get('details') or '')[:250],
        'timestamp': get_utc_now().isoformat()
    }
    logs.append(entry)
    attempt.proctoring_logs = json.dumps(logs[-100:])

    if severity in ('warning', 'critical'):
        attempt.warning_count = int(attempt.warning_count or 0) + 1
        log_audit(
            user_id,
            'QUIZ_PROCTORING_WARNING',
            'quiz_attempt',
            attempt.id,
            f"Quiz #{quiz.id} warning ({event_type}): {label}"
        )

    db.session.commit()
    return jsonify({
        'warning_count': int(attempt.warning_count or 0),
        'camera_verified': bool(attempt.camera_verified),
        'proctoring_logs': logs[-100:]
    }), 200


@quiz_bp.route('/<int:quiz_id>/submit', methods=['POST'])
@role_required('student')
def submit_quiz(quiz_id):
    user_id = int(get_jwt_identity())
    student = StudentProfile.query.filter_by(user_id=user_id).first()
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404
        
    quiz = Quiz.query.get_or_404(quiz_id)
    
    # Check if already submitted
    existing_attempt = QuizAttempt.query.filter_by(quiz_id=quiz.id, student_id=student.id).first()
    if existing_attempt and existing_attempt.status in ('submitted', 'graded'):
        return jsonify({'error': 'You have already submitted this quiz'}), 400
        
    # Check deadline (honor active in_progress attempts started before deadline + 2 min grace)
    now = datetime.now(timezone.utc)
    if quiz.start_time:
        q_start = quiz.start_time
        if q_start.tzinfo is None:
            q_start = q_start.replace(tzinfo=timezone.utc)
        if now < q_start:
            return jsonify({'error': f"Quiz opens on {q_start.strftime('%Y-%m-%d %H:%M UTC')}"}), 400

    quiz_deadline = quiz.deadline
    if quiz_deadline.tzinfo is None:
        quiz_deadline = quiz_deadline.replace(tzinfo=timezone.utc)

    allowed_until = quiz_deadline + timedelta(minutes=2)
    if existing_attempt and existing_attempt.status == 'in_progress' and existing_attempt.start_time:
        start_dt = existing_attempt.start_time
        if start_dt.tzinfo is None:
            start_dt = start_dt.replace(tzinfo=timezone.utc)
        if start_dt <= quiz_deadline:
            attempt_window_end = start_dt + timedelta(minutes=quiz.duration_minutes or 30, seconds=120)
            if attempt_window_end > allowed_until:
                allowed_until = attempt_window_end

    if now > allowed_until:
        return jsonify({'error': 'Quiz deadline has passed. Submissions are closed.'}), 400
        
    data = request.get_json() or {}
    answers_data = data.get('answers', []) # [{question_id, selected_option_id}]
    
    # Score calculation
    total_score = 0.0
    if existing_attempt and existing_attempt.status == 'in_progress':
        attempt = existing_attempt
        attempt.submit_time = get_utc_now()
        attempt.total_marks = quiz.total_marks
        attempt.status = 'graded'
        for old_ans in list(attempt.answers):
            db.session.delete(old_ans)
    else:
        attempt = QuizAttempt(
            quiz_id=quiz.id,
            student_id=student.id,
            start_time=get_utc_now(),
            submit_time=get_utc_now(),
            total_marks=quiz.total_marks,
            status='graded'
        )
        db.session.add(attempt)
    db.session.flush()
    
    for ans in answers_data:
        qid = ans.get('question_id')
        opt_id = ans.get('selected_option_id')
        question = QuizQuestion.query.get(qid)
        selected_option = QuizOption.query.get(opt_id) if opt_id else None
        
        is_correct = False
        marks_awarded = 0.0
        
        if selected_option and selected_option.is_correct:
            is_correct = True
            marks_awarded = float(question.marks) if question else 1.0
            total_score += marks_awarded
            
        q_ans = QuizAnswer(
            attempt_id=attempt.id,
            question_id=qid,
            selected_option_id=opt_id,
            is_correct=is_correct,
            marks_awarded=marks_awarded
        )
        db.session.add(q_ans)
        
    attempt.score = total_score

    # Merge any final proctoring summary sent on submit
    proctoring_summary = data.get('proctoring_summary') or {}
    if proctoring_summary.get('camera_verified'):
        attempt.camera_verified = True
    extra_warnings = int(proctoring_summary.get('warning_count') or 0)
    if extra_warnings > int(attempt.warning_count or 0):
        attempt.warning_count = extra_warnings
    client_logs = proctoring_summary.get('proctoring_logs')
    if isinstance(client_logs, list) and not attempt.proctoring_logs and len(client_logs) > 0:
        import json
        attempt.proctoring_logs = json.dumps(client_logs[-100:])

    db.session.commit()
    log_audit(user_id, 'SUBMIT_QUIZ', 'quiz_attempt', attempt.id, f"Scored {total_score}/{quiz.total_marks} on Quiz #{quiz.id}")
    
    create_notification(
        user_id,
        "Quiz Result Published",
        f"You scored {total_score}/{quiz.total_marks} ({round((total_score/quiz.total_marks*100) if quiz.total_marks else 0, 1)}%) in {quiz.title}.",
        type="quiz",
        link=f"/student/results"
    )
    
    return jsonify({
        'message': 'Quiz submitted and graded successfully',
        'attempt': attempt.to_dict(include_answers=True)
    }), 201


@quiz_bp.route('/<int:quiz_id>/analytics', methods=['GET'])
@role_required('teacher', 'admin')
def get_quiz_analytics(quiz_id):
    quiz = Quiz.query.get_or_404(quiz_id)
    attempts = QuizAttempt.query.filter(
        QuizAttempt.quiz_id == quiz.id,
        QuizAttempt.status.in_(['submitted', 'graded'])
    ).all()
    
    scores = [a.score for a in attempts]
    highest = max(scores) if scores else 0
    lowest = min(scores) if scores else 0
    average = round(sum(scores) / len(scores), 2) if scores else 0
    
    total_class_students = StudentProfile.query.filter_by(class_id=quiz.class_id).count()
    participation_rate = round((len(attempts) / total_class_students * 100), 1) if total_class_students > 0 else 0
    
    # Score distribution brackets
    # 0-25%, 26-50%, 51-75%, 76-100%
    dist = {'0-25%': 0, '26-50%': 0, '51-75%': 0, '76-100%': 0}
    for a in attempts:
        pct = (a.score / a.total_marks * 100) if a.total_marks > 0 else 0
        if pct <= 25:
            dist['0-25%'] += 1
        elif pct <= 50:
            dist['26-50%'] += 1
        elif pct <= 75:
            dist['51-75%'] += 1
        else:
            dist['76-100%'] += 1
            
    distribution_list = [{'range': k, 'count': v} for k, v in dist.items()]
    total_warnings = sum(int(a.warning_count or 0) for a in attempts)
    flagged_attempts_count = sum(1 for a in attempts if int(a.warning_count or 0) > 0)

    return jsonify({
        'quiz': quiz.to_dict(include_questions=False),
        'total_attempts': len(attempts),
        'total_students': total_class_students,
        'participation_rate': participation_rate,
        'highest_score': highest,
        'lowest_score': lowest,
        'average_score': average,
        'total_warnings': total_warnings,
        'flagged_attempts_count': flagged_attempts_count,
        'distribution': distribution_list,
        'attempts': [a.to_dict(include_answers=False) for a in attempts]
    }), 200


@quiz_bp.route('/attempts/<int:attempt_id>', methods=['GET'])
@role_required('teacher', 'student', 'admin')
def get_attempt_detail(attempt_id):
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    attempt = QuizAttempt.query.get_or_404(attempt_id)
    
    # Students can only view their own attempts
    if user.role == 'student' and attempt.student.user_id != user_id:
        return jsonify({'error': 'Unauthorized to view this attempt'}), 403
        
    data = attempt.to_dict(include_answers=True)
    # If show_answers is True, attach correct option for review
    if attempt.quiz.show_answers or user.role in ['teacher', 'admin']:
        for a in data['answers']:
            question = QuizQuestion.query.get(a['question_id'])
            if question:
                correct_opt = next((o for o in question.options if o.is_correct), None)
                a['correct_option_id'] = correct_opt.id if correct_opt else None
                a['correct_option_text'] = correct_opt.option_text if correct_opt else None
                
    return jsonify(data), 200


@quiz_bp.route('/<int:quiz_id>/class-marks', methods=['GET'])
@role_required('teacher', 'admin')
def get_quiz_class_marks(quiz_id):
    quiz = Quiz.query.get_or_404(quiz_id)
    students = StudentProfile.query.filter_by(class_id=quiz.class_id).all()
    
    result = []
    for s in students:
        attempt = QuizAttempt.query.filter(
            QuizAttempt.quiz_id == quiz_id,
            QuizAttempt.student_id == s.id,
            QuizAttempt.status.in_(['submitted', 'graded'])
        ).first()
        result.append({
            'student_id': s.id,
            'roll_number': s.roll_number,
            'student_name': s.user.full_name if s.user else 'Unknown',
            'student_photo': s.photo_url,
            'student_email': s.user.email if s.user else None,
            'has_attempted': attempt is not None,
            'score': attempt.score if attempt else None,
            'total_marks': quiz.total_marks,
            'percentage': round((attempt.score / quiz.total_marks * 100), 1) if attempt and quiz.total_marks else 0,
            'status': attempt.status if attempt else 'not_attempted',
            'feedback': attempt.feedback if attempt else None,
            'submit_time': attempt.submit_time.isoformat() if attempt and attempt.submit_time else None,
            'attempt_id': attempt.id if attempt else None,
            'camera_verified': bool(attempt.camera_verified) if attempt else False,
            'warning_count': int(attempt.warning_count or 0) if attempt else 0,
            'proctoring_logs': attempt.get_proctoring_logs_list() if attempt else []
        })
        
    result.sort(key=lambda x: x['roll_number'])
    return jsonify({
        'quiz': quiz.to_dict(include_questions=False),
        'students': result
    }), 200


@quiz_bp.route('/<int:quiz_id>/manual-grade', methods=['POST'])
@role_required('teacher')
def manual_grade_quiz(quiz_id):
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first_or_404()
    quiz = Quiz.query.get_or_404(quiz_id)
    
    data = request.get_json() or {}
    student_id = data.get('student_id')
    score = data.get('score')
    feedback = data.get('feedback', '')
    
    if student_id is None or score is None:
        return jsonify({'error': 'Student ID and score are required'}), 400
        
    try:
        score = float(score)
    except ValueError:
        return jsonify({'error': 'Score must be a valid number'}), 400
        
    if score < 0 or score > quiz.total_marks:
        return jsonify({'error': f'Score must be between 0 and {quiz.total_marks}'}), 400
        
    attempt = QuizAttempt.query.filter_by(quiz_id=quiz_id, student_id=student_id).first()
    if not attempt:
        attempt = QuizAttempt(
            quiz_id=quiz_id,
            student_id=student_id,
            start_time=get_utc_now(),
            submit_time=get_utc_now(),
            total_marks=quiz.total_marks,
            status='graded'
        )
        db.session.add(attempt)
        db.session.flush()
        
    attempt.score = score
    attempt.feedback = feedback
    attempt.status = 'graded'
    
    db.session.commit()
    log_audit(user_id, 'MANUAL_GRADE_QUIZ', 'quiz_attempt', attempt.id, f"Manually awarded {score}/{quiz.total_marks} to student #{student_id}")
    
    # Notify student
    stu = StudentProfile.query.get(student_id)
    if stu and stu.user:
        create_notification(
            stu.user_id,
            f"Quiz Marks Updated: {quiz.title}",
            f"Your score for {quiz.title} has been updated to {score}/{quiz.total_marks} pts.",
            type="quiz",
            link="/student/results"
        )
        
    return jsonify({'message': 'Quiz marks saved successfully', 'attempt': attempt.to_dict()}), 200
