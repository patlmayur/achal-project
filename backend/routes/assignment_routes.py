import os
from flask import Blueprint, request, jsonify, send_file, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime, timezone
from models import (
    db, Assignment, AssignmentAttachment, Submission, SubmissionFile,
    TeacherProfile, StudentProfile, User, TeacherSubjectAssignment, ClassModel
)
from utils import role_required, log_audit, save_uploaded_file, create_notification, get_utc_now

assignment_bp = Blueprint('assignments', __name__, url_prefix='/api/assignments')


def _build_assignment_student_rows(assignment):
    """Return sorted class student list merged with submission state and student photo."""
    students = StudentProfile.query.filter_by(class_id=assignment.class_id).all()
    subs_by_student = {
        sub.student_id: sub
        for sub in Submission.query.filter_by(assignment_id=assignment.id).all()
    }
    rows = []
    for s in students:
        sub = subs_by_student.get(s.id)
        rows.append({
            'student_id': s.id,
            'roll_number': s.roll_number,
            'prn': s.prn,
            'student_name': s.user.full_name if s.user else 'Unknown',
            'student_email': s.user.email if s.user else None,
            'student_photo': s.photo_url,
            'status': sub.status if sub else 'pending',
            'submitted_at': sub.submitted_at.isoformat() if sub and sub.submitted_at else None,
            'marks_obtained': sub.marks_obtained if sub else None,
            'feedback': sub.feedback if sub else None,
            'files': [f.to_dict() for f in sub.files] if sub else [],
            'submission_id': sub.id if sub else None
        })
    rows.sort(key=lambda x: x['roll_number'] or '')
    return rows


@assignment_bp.route('/teacher/submissions', methods=['GET'])
@role_required('teacher')
def get_teacher_submissions_overview():
    """Return all assignments/experiments, submissions, and per-student submission matrix for the logged-in teacher."""
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
    if not teacher:
        return jsonify({'error': 'Teacher profile not found'}), 404

    work_type = request.args.get('type')
    class_id = request.args.get('class_id', type=int)

    assign_query = Assignment.query.filter_by(teacher_id=teacher.id)
    if work_type in ('assignment', 'experiment'):
        assign_query = assign_query.filter_by(type=work_type)
    if class_id:
        assign_query = assign_query.filter_by(class_id=class_id)

    teacher_assignments = assign_query.order_by(Assignment.created_at.desc(), Assignment.id.desc()).all()
    assign_ids = [a.id for a in teacher_assignments]

    # All submissions across the teacher's matching assignments/experiments
    submissions = []
    if assign_ids:
        subs = Submission.query.filter(Submission.assignment_id.in_(assign_ids)).order_by(
            Submission.submitted_at.desc(), Submission.id.desc()
        ).all()
        submissions = [s.to_dict() for s in subs]

    # Map (assignment_id, student_id) -> submission
    sub_lookup = {}
    if assign_ids:
        for sub in Submission.query.filter(Submission.assignment_id.in_(assign_ids)).all():
            sub_lookup[(sub.assignment_id, sub.student_id)] = sub

    # Determine all classes associated with this teacher (allocations + created assignments)
    allocs = TeacherSubjectAssignment.query.filter_by(teacher_id=teacher.id).all()
    class_ids = set(a.class_id for a in allocs if a.class_id)
    for a in teacher_assignments:
        if a.class_id:
            class_ids.add(a.class_id)
    if class_id:
        class_ids = {class_id}

    students_query = StudentProfile.query.filter(StudentProfile.class_id.in_(class_ids)).all() if class_ids else []
    students_query.sort(key=lambda s: (s.class_id or 0, s.roll_number or ''))

    assignments_by_class = {}
    for a in teacher_assignments:
        assignments_by_class.setdefault(a.class_id, []).append(a)

    students_overview = []
    for s in students_query:
        class_assigns = assignments_by_class.get(s.class_id, [])
        coursework_rows = []
        submitted_count = 0
        graded_count = 0
        pending_count = 0

        for a in class_assigns:
            sub = sub_lookup.get((a.id, s.id))
            status = sub.status if sub else 'pending'
            has_files = bool(sub and len(sub.files) > 0)
            if sub and (has_files or sub.status in ('submitted', 'late', 'graded')):
                submitted_count += 1
            if sub and sub.status == 'graded':
                graded_count += 1
            if not sub or sub.status == 'pending':
                pending_count += 1

            coursework_rows.append({
                'assignment_id': a.id,
                'assignment_title': a.title,
                'assignment_type': a.type,
                'subject_name': a.subject.name if a.subject else None,
                'subject_code': a.subject.code if a.subject else None,
                'max_marks': a.max_marks,
                'due_date': a.due_date.isoformat() if a.due_date else None,
                'submission_id': sub.id if sub else None,
                'status': status,
                'submitted_at': sub.submitted_at.isoformat() if sub and sub.submitted_at else None,
                'marks_obtained': sub.marks_obtained if sub else None,
                'feedback': sub.feedback if sub else None,
                'files': [f.to_dict() for f in sub.files] if sub else []
            })

        year_code, year_label = (
            s.current_class.get_year_info()
            if s.current_class
            else ('SY' if (s.semester or 1) in (3, 4) else 'TY' if (s.semester or 1) in (5, 6) else 'FY' if (s.semester or 1) <= 2 else 'BE', None)
        )
        students_overview.append({
            'student_id': s.id,
            'roll_number': s.roll_number,
            'prn': s.prn,
            'student_name': s.user.full_name if s.user else 'Unknown',
            'student_email': s.user.email if s.user else None,
            'student_photo': s.photo_url,
            'class_id': s.class_id,
            'class_name': s.current_class.name if s.current_class else None,
            'year_code': year_code,
            'year_label': year_label,
            'total_assigned': len(class_assigns),
            'submitted_count': submitted_count,
            'graded_count': graded_count,
            'pending_count': pending_count,
            'coursework': coursework_rows
        })

    classes_list = []
    class_student_counts = {}
    if class_ids:
        for c in ClassModel.query.filter(ClassModel.id.in_(class_ids)).all():
            cnt = c.students.count()
            class_student_counts[c.id] = cnt
            yc, yl = c.get_year_info()
            classes_list.append({
                'id': c.id,
                'name': c.name,
                'semester': c.semester,
                'division': c.division,
                'year_code': yc,
                'year_label': yl,
                'student_count': cnt
            })

    assignments_payload = []
    for a in teacher_assignments:
        a_dict = a.to_dict()
        a_subs = [s for s in a.submissions if len(s.files) > 0 or s.status in ('submitted', 'late', 'graded')]
        a_graded = [s for s in a.submissions if s.status == 'graded']
        a_dict['total_students'] = class_student_counts.get(a.class_id, 0)
        a_dict['uploaded_count'] = sum(1 for s in a.submissions if len(s.files) > 0)
        a_dict['submitted_count'] = len(a_subs)
        a_dict['graded_count'] = len(a_graded)
        assignments_payload.append(a_dict)

    return jsonify({
        'assignments': assignments_payload,
        'submissions': submissions,
        'students': students_overview,
        'classes': classes_list
    }), 200

@assignment_bp.route('', methods=['GET'])
@role_required('teacher', 'student', 'admin')
def get_assignments():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    work_type = request.args.get('type') # 'assignment' or 'experiment'
    class_id = request.args.get('class_id')
    subject_id = request.args.get('subject_id')
    
    query = Assignment.query
    if work_type:
        query = query.filter_by(type=work_type)
        
    student_id = None
    if user.role == 'student':
        stu = user.student_profile
        if not stu or not stu.class_id:
            return jsonify([]), 200
        query = query.filter_by(class_id=stu.class_id, is_published=True, is_archived=False)
        student_id = stu.id
    elif user.role == 'teacher':
        t = user.teacher_profile
        if t:
            query = query.filter_by(teacher_id=t.id)
            
    if class_id:
        query = query.filter_by(class_id=class_id)
    if subject_id:
        query = query.filter_by(subject_id=subject_id)
        
    assignments = query.order_by(Assignment.due_date.asc(), Assignment.id.desc()).all()
    return jsonify([a.to_dict(student_id=student_id) for a in assignments]), 200


@assignment_bp.route('/<int:assign_id>', methods=['GET'])
@role_required('teacher', 'student', 'admin')
def get_assignment_detail(assign_id):
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    assignment = Assignment.query.get_or_404(assign_id)
    
    student_id = None
    if user.role == 'student':
        stu = user.student_profile
        if not stu or assignment.class_id != stu.class_id:
            return jsonify({'error': 'You can only view coursework assigned to your own class/year'}), 403
        student_id = stu.id
    data = assignment.to_dict(student_id=student_id)
    
    # If teacher or admin, also include list of submissions and full class student list
    if user.role in ['teacher', 'admin']:
        subs = Submission.query.filter_by(assignment_id=assign_id).all()
        data['submissions_list'] = [s.to_dict() for s in subs]
        data['all_students'] = _build_assignment_student_rows(assignment)
        
    return jsonify(data), 200


@assignment_bp.route('', methods=['POST'])
@role_required('teacher')
def create_assignment():
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
    if not teacher:
        return jsonify({'error': 'Teacher profile not found'}), 404
        
    title = request.form.get('title')
    subject_id = request.form.get('subject_id')
    class_id = request.form.get('class_id')
    work_type = request.form.get('type', 'assignment')
    description = request.form.get('description', '')
    instructions = request.form.get('instructions', '')
    max_marks = int(request.form.get('max_marks', 25))
    submission_start_str = request.form.get('submission_start')
    due_date_str = request.form.get('due_date')
    allow_resubmission = request.form.get('allow_resubmission', 'true').lower() == 'true'
    
    if not title or not subject_id or not class_id or not due_date_str:
        return jsonify({'error': 'Title, Subject, Class, and Due Date are required'}), 400
        
    try:
        due_date = datetime.fromisoformat(due_date_str.replace('Z', '+00:00'))
    except Exception:
        return jsonify({'error': 'Invalid ISO due date format'}), 400

    submission_start = None
    if submission_start_str and str(submission_start_str).strip():
        try:
            submission_start = datetime.fromisoformat(str(submission_start_str).replace('Z', '+00:00'))
        except Exception:
            return jsonify({'error': 'Invalid ISO submission start date format'}), 400
        if submission_start >= due_date:
            return jsonify({'error': 'Submission start date/time must be earlier than the deadline'}), 400
        
    assignment = Assignment(
        title=title,
        description=description,
        instructions=instructions,
        subject_id=subject_id,
        class_id=class_id,
        teacher_id=teacher.id,
        type=work_type,
        max_marks=max_marks,
        submission_start=submission_start,
        due_date=due_date,
        is_published=True,
        allow_resubmission=allow_resubmission
    )
    db.session.add(assignment)
    db.session.flush()
    
    # Process file uploads (PDF, DOC, DOCX up to 20MB)
    files = request.files.getlist('files')
    for file in files:
        if file and file.filename != '':
            try:
                saved = save_uploaded_file(file, subfolder='assignment_materials')
                if saved:
                    attachment = AssignmentAttachment(
                        assignment_id=assignment.id,
                        file_name=saved['file_name'],
                        original_name=saved['original_name'],
                        file_path=saved['file_path'],
                        file_size=saved['file_size'],
                        file_type=saved['file_type']
                    )
                    db.session.add(attachment)
            except ValueError as ve:
                db.session.rollback()
                return jsonify({'error': str(ve)}), 400
                
    db.session.commit()
    log_audit(user_id, 'CREATE_ASSIGNMENT', 'assignment', assignment.id, f"Created {work_type}: {title}")
    
    # Notify class students
    students = StudentProfile.query.filter_by(class_id=class_id).all()
    for s in students:
        create_notification(
            s.user_id,
            f"New {work_type.capitalize()}: {title}",
            f"A new {work_type} has been posted. Due on {due_date.strftime('%Y-%m-%d %H:%M')}.",
            type="assignment",
            link=f"/student/{work_type}s"
        )
        
    return jsonify(assignment.to_dict()), 201


@assignment_bp.route('/<int:assign_id>', methods=['PUT'])
@role_required('teacher', 'admin')
def update_assignment(assign_id):
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    assignment = Assignment.query.get_or_404(assign_id)
    
    if user.role == 'teacher':
        teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
        if not teacher or assignment.teacher_id != teacher.id:
            return jsonify({'error': 'You can only edit assignments allocated to your faculty account'}), 403
            
    data = request.form if request.form else (request.get_json() or {})
    
    if 'title' in data and data['title']:
        assignment.title = str(data['title']).strip()
    if 'description' in data:
        assignment.description = str(data['description']).strip()
    if 'instructions' in data:
        assignment.instructions = str(data['instructions']).strip()
    if 'max_marks' in data and data['max_marks'] is not None and str(data['max_marks']).strip() != '':
        try:
            val = int(data['max_marks'])
            if val <= 0:
                return jsonify({'error': 'Maximum marks must be greater than 0'}), 400
            assignment.max_marks = val
        except ValueError:
            return jsonify({'error': 'Invalid maximum marks value'}), 400
    if 'due_date' in data and data['due_date']:
        try:
            assignment.due_date = datetime.fromisoformat(str(data['due_date']).replace('Z', '+00:00'))
        except Exception:
            pass
    if 'submission_start' in data:
        raw_start = data['submission_start']
        if raw_start is None or str(raw_start).strip() == '':
            assignment.submission_start = None
        else:
            try:
                parsed_start = datetime.fromisoformat(str(raw_start).replace('Z', '+00:00'))
                due_cmp = assignment.due_date
                if due_cmp and due_cmp.tzinfo is None:
                    due_cmp = due_cmp.replace(tzinfo=timezone.utc)
                if parsed_start.tzinfo is None:
                    parsed_start = parsed_start.replace(tzinfo=timezone.utc)
                if due_cmp and parsed_start >= due_cmp:
                    return jsonify({'error': 'Submission start date/time must be earlier than the deadline'}), 400
                assignment.submission_start = parsed_start
            except Exception:
                return jsonify({'error': 'Invalid submission start date format'}), 400
            
    db.session.commit()
    log_audit(user_id, 'UPDATE_ASSIGNMENT', 'assignment', assignment.id, f"Teacher adjusted marks to {assignment.max_marks} for {assignment.title}")
    
    return jsonify({
        'message': 'Coursework updated successfully',
        'assignment': assignment.to_dict()
    }), 200


@assignment_bp.route('/<int:assign_id>', methods=['DELETE'])
@role_required('teacher', 'admin')
def delete_assignment(assign_id):
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    assignment = Assignment.query.get_or_404(assign_id)
    
    if user.role == 'teacher':
        teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
        if not teacher or assignment.teacher_id != teacher.id:
            return jsonify({'error': 'You can only delete assignments allocated to your faculty account'}), 403
            
    # Remove files from filesystem
    for att in assignment.attachments:
        try:
            if os.path.exists(att.file_path):
                os.remove(att.file_path)
        except Exception:
            pass
            
    for sub in assignment.submissions:
        for sf in sub.files:
            try:
                if os.path.exists(sf.file_path):
                    os.remove(sf.file_path)
            except Exception:
                pass
                
    db.session.delete(assignment)
    db.session.commit()
    log_audit(user_id, 'DELETE_ASSIGNMENT', 'assignment', assign_id, f"Deleted assignment #{assign_id}")
    
    return jsonify({'message': 'Coursework deleted successfully'}), 200


@assignment_bp.route('/attachments/<int:att_id>', methods=['DELETE'])
@role_required('teacher', 'admin')
def delete_assignment_attachment(att_id):
    """Allow teacher or admin to delete an individual posted material/attachment."""
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    att = AssignmentAttachment.query.get_or_404(att_id)
    assignment = att.assignment

    if user.role == 'teacher':
        teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
        if not teacher or not assignment or assignment.teacher_id != teacher.id:
            return jsonify({'error': 'You can only delete materials posted by your account'}), 403

    try:
        if att.file_path and os.path.exists(att.file_path):
            os.remove(att.file_path)
    except Exception:
        pass

    orig_name = att.original_name
    db.session.delete(att)
    db.session.commit()
    log_audit(user_id, 'DELETE_ASSIGNMENT_MATERIAL', 'assignment_attachment', att_id, f"Deleted material '{orig_name}'")

    return jsonify({'message': 'Posted material deleted successfully'}), 200


@assignment_bp.route('/<int:assign_id>/submit', methods=['POST'])
@role_required('student')
def submit_assignment(assign_id):
    user_id = int(get_jwt_identity())
    student = StudentProfile.query.filter_by(user_id=user_id).first()
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404
        
    assignment = Assignment.query.get_or_404(assign_id)
    if assignment.class_id != student.class_id:
        return jsonify({'error': 'You can only submit coursework for your own enrolled class/year'}), 403
    
    # Check if existing submission
    existing_sub = Submission.query.filter_by(assignment_id=assign_id, student_id=student.id).first()
    if existing_sub and not assignment.allow_resubmission:
        return jsonify({'error': 'Resubmission is not permitted for this assignment'}), 400
        
    now = datetime.now(timezone.utc)
    if assignment.submission_start:
        sub_start = assignment.submission_start
        if sub_start.tzinfo is None:
            sub_start = sub_start.replace(tzinfo=timezone.utc)
        if now < sub_start:
            return jsonify({'error': f"Submission window opens on {sub_start.strftime('%Y-%m-%d %H:%M UTC')}"}), 400

    due_date = assignment.due_date
    if due_date:
        if due_date.tzinfo is None:
            due_date = due_date.replace(tzinfo=timezone.utc)
        status = 'late' if now > due_date else 'submitted'
    else:
        status = 'submitted'
    
    if existing_sub:
        submission = existing_sub
        submission.status = status
        submission.submitted_at = get_utc_now()
        # Remove old files if any
        for old_file in submission.files:
            try:
                if os.path.exists(old_file.file_path):
                    os.remove(old_file.file_path)
            except Exception:
                pass
            db.session.delete(old_file)
    else:
        submission = Submission(
            assignment_id=assign_id,
            student_id=student.id,
            status=status,
            submitted_at=get_utc_now()
        )
        db.session.add(submission)
        db.session.flush()
        
    # Process submitted document
    files = request.files.getlist('files')
    if not files or all(f.filename == '' for f in files):
        return jsonify({'error': 'Please upload at least one PDF, DOC, or DOCX file (up to 20MB)'}), 400
        
    for file in files:
        if file and file.filename != '':
            try:
                saved = save_uploaded_file(file, subfolder='student_submissions')
                if saved:
                    sub_file = SubmissionFile(
                        submission_id=submission.id,
                        file_name=saved['file_name'],
                        original_name=saved['original_name'],
                        file_path=saved['file_path'],
                        file_size=saved['file_size'],
                        file_type=saved['file_type']
                    )
                    db.session.add(sub_file)
            except ValueError as ve:
                db.session.rollback()
                return jsonify({'error': str(ve)}), 400
                
    db.session.commit()
    log_audit(user_id, 'SUBMIT_WORK', 'submission', submission.id, f"Uploaded submission for {assignment.title} (Status: {status})")
    
    return jsonify({
        'message': 'Work submitted successfully',
        'submission': submission.to_dict()
    }), 201


@assignment_bp.route('/submissions/<int:sub_id>/grade', methods=['POST'])
@role_required('teacher')
def grade_submission(sub_id):
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
    if not teacher:
        return jsonify({'error': 'Teacher profile not found'}), 404
        
    submission = Submission.query.get_or_404(sub_id)
    data = request.get_json() or {}
    marks = data.get('marks')
    feedback = data.get('feedback', '')
    
    if marks is None:
        return jsonify({'error': 'Marks are required'}), 400
        
    try:
        marks = float(marks)
    except ValueError:
        return jsonify({'error': 'Marks must be a numeric value'}), 400
        
    max_marks = submission.assignment.max_marks
    if marks < 0 or marks > max_marks:
        return jsonify({'error': f'Marks must be between 0 and {max_marks}'}), 400
        
    submission.marks_obtained = marks
    submission.feedback = feedback
    submission.status = 'graded'
    submission.graded_by = teacher.id
    submission.graded_at = get_utc_now()
    
    db.session.commit()
    log_audit(user_id, 'GRADE_SUBMISSION', 'submission', submission.id, f"Awarded {marks}/{max_marks} marks")
    
    # Notify student
    stu = submission.student
    if stu and stu.user:
        create_notification(
            stu.user_id,
            f"Graded: {submission.assignment.title}",
            f"Your work has been graded. Marks: {marks}/{max_marks}. Feedback: {feedback or 'Good job!'}",
            type="success",
            link="/student/results"
        )
        
    return jsonify({
        'message': 'Submission graded successfully',
        'submission': submission.to_dict()
    }), 200


@assignment_bp.route('/<int:assign_id>/class-marks', methods=['GET'])
@role_required('teacher', 'admin')
def get_assignment_class_marks(assign_id):
    assignment = Assignment.query.get_or_404(assign_id)
    return jsonify({
        'assignment': assignment.to_dict(),
        'students': _build_assignment_student_rows(assignment)
    }), 200


@assignment_bp.route('/<int:assign_id>/manual-grade', methods=['POST'])
@role_required('teacher')
def manual_grade_student(assign_id):
    user_id = int(get_jwt_identity())
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first_or_404()
    assignment = Assignment.query.get_or_404(assign_id)
    
    data = request.get_json() or {}
    student_id = data.get('student_id')
    marks = data.get('marks')
    feedback = data.get('feedback', '')
    
    if student_id is None or marks is None:
        return jsonify({'error': 'Student ID and marks are required'}), 400
        
    try:
        marks = float(marks)
    except ValueError:
        return jsonify({'error': 'Marks must be a valid number'}), 400
        
    if marks < 0 or marks > assignment.max_marks:
        return jsonify({'error': f'Marks must be between 0 and {assignment.max_marks}'}), 400
        
    sub = Submission.query.filter_by(assignment_id=assign_id, student_id=student_id).first()
    if not sub:
        sub = Submission(
            assignment_id=assign_id,
            student_id=student_id,
            status='graded',
            submitted_at=get_utc_now()
        )
        db.session.add(sub)
        db.session.flush()
        
    sub.marks_obtained = marks
    sub.feedback = feedback
    sub.status = 'graded'
    sub.graded_by = teacher.id
    sub.graded_at = get_utc_now()
    
    db.session.commit()
    log_audit(user_id, 'MANUAL_GRADE_ASSIGNMENT', 'submission', sub.id, f"Manually awarded {marks}/{assignment.max_marks} to student #{student_id}")
    
    # Notify student
    stu = StudentProfile.query.get(student_id)
    if stu and stu.user:
        create_notification(
            stu.user_id,
            f"Marks Updated: {assignment.title}",
            f"Your marks for {assignment.title} have been recorded as {marks}/{assignment.max_marks}.",
            type="success",
            link="/student/results"
        )
        
    return jsonify({'message': 'Marks saved successfully', 'submission': sub.to_dict()}), 200


@assignment_bp.route('/<int:assign_id>/evaluate-batch', methods=['POST'])
@role_required('teacher', 'admin')
def evaluate_assignment_batch(assign_id):
    """Batch-save marks, remarks, and visibility flags for a single assignment or experiment."""
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    teacher = TeacherProfile.query.filter_by(user_id=user_id).first()
    assignment = Assignment.query.get_or_404(assign_id)

    if user.role == 'teacher' and (not teacher or assignment.teacher_id != teacher.id):
        return jsonify({'error': 'You can only evaluate coursework assigned to your account'}), 403

    data = request.get_json() or {}
    if 'show_marks_to_student' in data:
        assignment.show_marks_to_student = bool(data['show_marks_to_student'])
    if 'show_remark_to_student' in data:
        assignment.show_remark_to_student = bool(data['show_remark_to_student'])

    grades = data.get('grades', [])
    updated_count = 0
    for item in grades:
        student_id = item.get('student_id')
        raw_marks = item.get('marks')
        feedback = item.get('feedback', '')
        if student_id is None:
            continue

        sub = Submission.query.filter_by(assignment_id=assign_id, student_id=student_id).first()

        # Skip students with blank marks unless they already have a submission with feedback to update
        if raw_marks is None or str(raw_marks).strip() == '':
            if sub and feedback != (sub.feedback or ''):
                sub.feedback = feedback
                updated_count += 1
            continue

        try:
            marks = float(raw_marks)
        except (TypeError, ValueError):
            return jsonify({'error': f'Invalid marks value for student #{student_id}'}), 400

        if marks < 0 or marks > assignment.max_marks:
            return jsonify({'error': f'Marks must be between 0 and {assignment.max_marks}'}), 400

        if not sub:
            sub = Submission(
                assignment_id=assign_id,
                student_id=student_id,
                status='graded',
                submitted_at=get_utc_now()
            )
            db.session.add(sub)
            db.session.flush()

        sub.marks_obtained = marks
        sub.feedback = feedback
        sub.status = 'graded'
        sub.graded_by = teacher.id if teacher else None
        sub.graded_at = get_utc_now()
        updated_count += 1

    db.session.commit()
    log_audit(
        user_id,
        'BATCH_EVALUATE_ASSIGNMENT',
        'assignment',
        assignment.id,
        f"Saved evaluation for {updated_count} student(s) in {assignment.title}"
    )

    return jsonify({
        'message': f'Evaluation saved for {assignment.title}',
        'assignment': assignment.to_dict(),
        'students': _build_assignment_student_rows(assignment)
    }), 200


def _authorize_and_locate_file(file_name):
    """Authorize token access and resolve target assignment/submission file record."""
    from flask_jwt_extended import decode_token
    token = None
    auth_header = request.headers.get('Authorization')
    if auth_header and auth_header.startswith('Bearer '):
        token = auth_header.split(' ')[1]
    elif request.args.get('token'):
        token = request.args.get('token')

    if not token:
        return None, (jsonify({'error': 'Authorization token is missing', 'message': 'Missing token header or parameter'}), 401)

    try:
        decoded = decode_token(token)
        user_id = int(decoded['sub'])
    except Exception as e:
        return None, (jsonify({'error': 'Invalid or expired token', 'message': str(e)}), 401)

    user = User.query.get(user_id)
    if not user:
        return None, (jsonify({'error': 'Unauthorized user'}), 401)

    attachment = AssignmentAttachment.query.filter_by(file_name=file_name).first()
    sub_file = SubmissionFile.query.filter_by(file_name=file_name).first()

    target_record = attachment or sub_file
    if not target_record:
        return None, (jsonify({'error': 'File not found'}), 404)

    # Enforce role isolation: student can only access general attachments or their own submitted files
    if user.role == 'student' and sub_file:
        if sub_file.submission.student.user_id != user_id:
            return None, (jsonify({'error': 'Forbidden: You cannot access files submitted by another student'}), 403)

    if not os.path.exists(target_record.file_path):
        return None, (jsonify({'error': 'File not found on storage server'}), 404)

    return target_record, None


def _serve_assignment_file(file_name, as_attachment=True):
    target_record, err_resp = _authorize_and_locate_file(file_name)
    if err_resp:
        return err_resp

    ext = (target_record.file_type or '').lower()
    if not ext and '.' in target_record.original_name:
        ext = target_record.original_name.rsplit('.', 1)[-1].lower()

    mimetype = 'application/pdf' if ext == 'pdf' else (
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' if ext == 'docx' else (
            'application/msword' if ext == 'doc' else None
        )
    )

    return send_file(
        target_record.file_path,
        as_attachment=as_attachment,
        mimetype=mimetype,
        download_name=target_record.original_name
    )


def _extract_docx_html(file_path):
    """Extract readable paragraphs and tables from a .docx archive using Python stdlib."""
    import html as html_lib
    import zipfile
    import xml.etree.ElementTree as ET

    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    parts = []
    with zipfile.ZipFile(file_path, 'r') as zf:
        if 'word/document.xml' not in zf.namelist():
            raise ValueError('Not a valid .docx document')
        root = ET.fromstring(zf.read('word/document.xml'))

    body = root.find('w:body', ns)
    if body is None:
        return '<p>(Empty document)</p>'

    for child in body:
        tag = child.tag.split('}')[-1]
        if tag == 'p':
            texts = [t.text for t in child.findall('.//w:t', ns) if t.text]
            line = ''.join(texts).strip()
            if line:
                parts.append(f"<p>{html_lib.escape(line)}</p>")
        elif tag == 'tbl':
            rows_html = []
            for tr in child.findall('.//w:tr', ns):
                cells_html = []
                for tc in tr.findall('.//w:tc', ns):
                    c_texts = []
                    for p in tc.findall('.//w:p', ns):
                        p_txt = ''.join(t.text for t in p.findall('.//w:t', ns) if t.text).strip()
                        if p_txt:
                            c_texts.append(html_lib.escape(p_txt))
                    cells_html.append(f"<td>{'<br/>'.join(c_texts)}</td>")
                if cells_html:
                    rows_html.append(f"<tr>{''.join(cells_html)}</tr>")
            if rows_html:
                parts.append(f"<table>{''.join(rows_html)}</table>")

    return '\n'.join(parts) if parts else '<p>(Document contains no readable text)</p>'


def _extract_legacy_doc_html(file_path):
    """Best-effort readable text extraction for legacy binary .doc files."""
    import html as html_lib
    import re

    with open(file_path, 'rb') as f:
        raw = f.read()

    # Try UTF-16LE runs (standard Word Unicode stream) and ASCII fallback
    utf16_chunks = re.findall(rb'(?:[\x20-\x7e\r\n\t]\x00){4,}', raw)
    lines = []
    for chunk in utf16_chunks:
        try:
            text = chunk.decode('utf-16-le', errors='ignore').strip()
            if text and not any(skip in text for skip in ('Microsoft Word', 'MSWordDoc', 'Root Entry', 'Word.Document')):
                lines.append(text)
        except Exception:
            continue

    if not lines:
        ascii_chunks = re.findall(rb'[\x20-\x7e\r\n\t]{5,}', raw)
        lines = [c.decode('latin-1', errors='ignore').strip() for c in ascii_chunks if c.strip()]

    paragraphs = []
    for block in lines[:500]:
        for sub in block.splitlines():
            clean = sub.strip()
            if clean:
                paragraphs.append(f"<p>{html_lib.escape(clean)}</p>")

    return '\n'.join(paragraphs) if paragraphs else '<p>Unable to extract inline text from this .doc binary. Please use Download to open it in Microsoft Word.</p>'


@assignment_bp.route('/files/download/<string:file_name>', methods=['GET'])
def download_file(file_name):
    return _serve_assignment_file(file_name, as_attachment=True)


@assignment_bp.route('/files/view/<string:file_name>', methods=['GET'])
def view_file(file_name):
    return _serve_assignment_file(file_name, as_attachment=False)


@assignment_bp.route('/files/preview/<string:file_name>', methods=['GET'])
def preview_file(file_name):
    """Return safe HTML preview for Word (.docx / .doc) and plain-text files."""
    import html as html_lib

    target_record, err_resp = _authorize_and_locate_file(file_name)
    if err_resp:
        return err_resp

    ext = (target_record.file_type or '').lower()
    if not ext and '.' in target_record.original_name:
        ext = target_record.original_name.rsplit('.', 1)[-1].lower()

    note = None
    try:
        if ext == 'docx':
            try:
                content_html = _extract_docx_html(target_record.file_path)
            except Exception:
                # Some files saved with .docx extension may actually be binary .doc or RTF
                content_html = _extract_legacy_doc_html(target_record.file_path)
                note = 'Rendered using fallback document text extractor.'
        elif ext == 'doc':
            content_html = _extract_legacy_doc_html(target_record.file_path)
            note = 'Legacy .doc preview (download original for exact page layout & images).'
        elif ext in ('txt', 'md', 'csv', 'json', 'log'):
            with open(target_record.file_path, 'r', encoding='utf-8', errors='replace') as f:
                content_html = f"<pre>{html_lib.escape(f.read())}</pre>"
        else:
            return jsonify({'error': f'HTML preview not supported for .{ext} files'}), 400
    except Exception as exc:
        return jsonify({'error': f'Could not generate document preview: {str(exc)}'}), 500

    return jsonify({
        'file_name': target_record.original_name,
        'file_type': ext,
        'html': content_html,
        'note': note
    }), 200
