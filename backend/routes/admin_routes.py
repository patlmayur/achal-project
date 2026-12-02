from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from models import (
    db, User, StudentProfile, TeacherProfile, Department, Course,
    ClassModel, Subject, TeacherSubjectAssignment, AttendanceRecord,
    AttendanceSession, Quiz, Assignment, AuditLog, FeeStructure
)
from utils import role_required, log_audit, create_notification

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')

@admin_bp.route('/stats', methods=['GET'])
@role_required('admin')
def get_stats():
    total_students = User.query.filter_by(role='student').count()
    total_teachers = User.query.filter_by(role='teacher').count()
    total_departments = Department.query.count()
    total_classes = ClassModel.query.count()
    total_subjects = Subject.query.count()
    total_quizzes = Quiz.query.count()
    total_assignments = Assignment.query.count()
    
    # Calculate college-wide attendance percentage
    total_records = AttendanceRecord.query.count()
    present_records = AttendanceRecord.query.filter(AttendanceRecord.status == 'present').count()
    avg_attendance = round((present_records / total_records * 100), 1) if total_records > 0 else 0.0
    
    # Department-wise student distribution
    dept_stats = []
    departments = Department.query.all()
    for d in departments:
        dept_stats.append({
            'department_name': d.name,
            'code': d.code,
            'students_count': d.students.count(),
            'teachers_count': d.teachers.count(),
            'subjects_count': d.subjects.count()
        })
        
    return jsonify({
        'total_students': total_students,
        'total_teachers': total_teachers,
        'total_departments': total_departments,
        'total_classes': total_classes,
        'total_subjects': total_subjects,
        'total_quizzes': total_quizzes,
        'total_assignments': total_assignments,
        'avg_attendance': avg_attendance,
        'department_stats': dept_stats
    }), 200


# ----------------- User Management ----------------- #
@admin_bp.route('/users', methods=['GET'])
@role_required('admin')
def get_users():
    role_filter = request.args.get('role')
    query = User.query
    if role_filter:
        query = query.filter_by(role=role_filter)
    users = query.order_by(User.id.desc()).all()
    return jsonify([u.to_dict() for u in users]), 200


@admin_bp.route('/users', methods=['POST'])
@role_required('admin')
def create_user():
    admin_id = int(get_jwt_identity())
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    full_name = data.get('full_name', '').strip()
    role = data.get('role', 'student')
    password = data.get('password', 'College@123')
    
    if not email or not full_name:
        return jsonify({'error': 'Full name and email are required'}), 400
        
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'User with this email already exists'}), 400
        
    user = User(email=email, full_name=full_name, role=role, is_active=True)
    user.set_password(password)
    db.session.add(user)
    db.session.flush()
    
    if role == 'student':
        roll = data.get('roll_number') or f"STU{user.id:04d}"
        class_id = data.get('class_id')
        class_obj = ClassModel.query.get(int(class_id)) if class_id else None
        sp = StudentProfile(
            user_id=user.id,
            roll_number=roll,
            prn=data.get('prn'),
            department_id=class_obj.department_id if class_obj else data.get('department_id'),
            class_id=class_obj.id if class_obj else class_id,
            academic_year=class_obj.academic_year if class_obj else data.get('academic_year', '2025-2026'),
            semester=class_obj.semester if class_obj else data.get('semester', 1),
            division=class_obj.division if class_obj else data.get('division', 'A'),
            admission_year=data.get('admission_year', 2025),
            mobile_number=data.get('mobile_number'),
            college_email=email
        )
        sp.calculate_completion()
        db.session.add(sp)
    elif role == 'teacher':
        emp_id = data.get('employee_id') or f"EMP{user.id:03d}"
        tp = TeacherProfile(
            user_id=user.id,
            employee_id=emp_id,
            department_id=data.get('department_id'),
            designation=data.get('designation', 'Assistant Professor'),
            qualification=data.get('qualification'),
            mobile_number=data.get('mobile_number')
        )
        db.session.add(tp)
        
    db.session.commit()
    log_audit(admin_id, 'ADMIN_CREATE_USER', 'user', user.id, f"Created {role} user: {email}")
    return jsonify({'message': 'User created successfully', 'user': user.to_dict()}), 201


@admin_bp.route('/users/batch', methods=['POST'])
@role_required('admin')
def create_users_batch():
    admin_id = int(get_jwt_identity())
    data = request.get_json() or {}
    user_list = data.get('users', [])
    
    if not isinstance(user_list, list) or len(user_list) == 0:
        return jsonify({'error': 'Please provide an array of users with full_name, email, and role'}), 400
        
    created_users = []
    errors = []
    
    for idx, u_data in enumerate(user_list):
        email = u_data.get('email', '').strip().lower()
        full_name = u_data.get('full_name', '').strip()
        role = u_data.get('role', 'student')
        password = u_data.get('password') or 'College@123'
        
        if not email or not full_name:
            errors.append({'row': idx + 1, 'email': email, 'error': 'Name and Email are required'})
            continue
            
        if User.query.filter_by(email=email).first():
            errors.append({'row': idx + 1, 'email': email, 'error': f"Email '{email}' is already in use"})
            continue
            
        try:
            user = User(email=email, full_name=full_name, role=role, is_active=True)
            user.set_password(password)
            db.session.add(user)
            db.session.flush()
            
            # Safely resolve department
            dept_val = u_data.get('department_id') or u_data.get('department')
            resolved_dept_id = None
            if dept_val:
                if isinstance(dept_val, int) or (isinstance(dept_val, str) and dept_val.isdigit()):
                    resolved_dept_id = int(dept_val)
                else:
                    d_match = Department.query.filter(
                        (Department.code.ilike(str(dept_val).strip())) | 
                        (Department.name.ilike(str(dept_val).strip()))
                    ).first()
                    if d_match:
                        resolved_dept_id = d_match.id

            # Safely resolve class
            class_val = u_data.get('class_id')
            resolved_class_id = None
            if class_val:
                if isinstance(class_val, int) or (isinstance(class_val, str) and class_val.isdigit()):
                    resolved_class_id = int(class_val)
                else:
                    c_match = ClassRoom.query.filter(ClassRoom.name.ilike(str(class_val).strip())).first()
                    if c_match:
                        resolved_class_id = c_match.id

            if role == 'student':
                roll = u_data.get('roll_number') or f"STU{user.id:04d}"
                sp = StudentProfile(
                    user_id=user.id,
                    roll_number=roll,
                    prn=u_data.get('prn'),
                    department_id=resolved_dept_id,
                    class_id=resolved_class_id,
                    academic_year=u_data.get('academic_year', '2025-2026'),
                    semester=int(u_data.get('semester', 1)),
                    division=u_data.get('division', 'A'),
                    admission_year=int(u_data.get('admission_year', 2025)),
                    mobile_number=u_data.get('mobile_number'),
                    college_email=email
                )
                sp.calculate_completion()
                db.session.add(sp)
            elif role == 'teacher':
                emp_id = u_data.get('employee_id') or f"EMP{user.id:03d}"
                tp = TeacherProfile(
                    user_id=user.id,
                    employee_id=emp_id,
                    department_id=resolved_dept_id,
                    designation=u_data.get('designation', 'Assistant Professor'),
                    qualification=u_data.get('qualification'),
                    mobile_number=u_data.get('mobile_number')
                )
                db.session.add(tp)
                
            created_users.append(user.to_dict())
        except Exception as e:
            errors.append({'row': idx + 1, 'email': email, 'error': str(e)})
            
    db.session.commit()
    log_audit(admin_id, 'ADMIN_BATCH_CREATE_USERS', 'user', None, f"Batch created {len(created_users)} users (Skipped/Errors: {len(errors)})")
    
    return jsonify({
        'message': f"Created {len(created_users)} users successfully" if len(created_users) > 0 else "No users created",
        'created_count': len(created_users),
        'created_users': created_users,
        'errors': errors
    }), (201 if len(created_users) > 0 else 400)


@admin_bp.route('/users/<int:user_id>/toggle-status', methods=['PATCH'])
@role_required('admin')
def toggle_user_status(user_id):
    admin_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    if user.id == admin_id:
        return jsonify({'error': 'Cannot deactivate your own administrator account'}), 400
    user.is_active = not user.is_active
    db.session.commit()
    log_audit(admin_id, 'USER_STATUS_CHANGE', 'user', user.id, f"Status set to {user.is_active}")
    return jsonify({'message': f"User {'activated' if user.is_active else 'deactivated'} successfully", 'is_active': user.is_active}), 200


@admin_bp.route('/users/<int:user_id>', methods=['DELETE'])
@role_required('admin')
def delete_user(user_id):
    admin_id = int(get_jwt_identity())
    user = User.query.get_or_404(user_id)
    if user.id == admin_id:
        return jsonify({'error': 'Cannot delete your own administrator account'}), 400
    email = user.email
    db.session.delete(user)
    db.session.commit()
    log_audit(admin_id, 'DELETE_USER', 'user', user_id, f"Deleted user: {email}")
    return jsonify({'message': 'User deleted successfully'}), 200


# ----------------- Departments, Courses, Classes, Subjects ----------------- #
@admin_bp.route('/departments', methods=['GET'])
def get_departments():
    depts = Department.query.order_by(Department.name.asc()).all()
    return jsonify([d.to_dict() for d in depts]), 200


@admin_bp.route('/departments', methods=['POST'])
@role_required('admin')
def create_department():
    admin_id = int(get_jwt_identity())
    data = request.get_json() or {}
    name = data.get('name', '').strip()
    code = data.get('code', '').strip().upper()
    if not name or not code:
        return jsonify({'error': 'Name and Code are required'}), 400
    dept = Department(name=name, code=code, description=data.get('description'))
    db.session.add(dept)
    db.session.commit()
    log_audit(admin_id, 'CREATE_DEPT', 'department', dept.id, f"Created {name}")
    return jsonify(dept.to_dict()), 201


@admin_bp.route('/courses', methods=['GET'])
def get_courses():
    courses = Course.query.all()
    return jsonify([c.to_dict() for c in courses]), 200


@admin_bp.route('/courses', methods=['POST'])
@role_required('admin')
def create_course():
    data = request.get_json() or {}
    course = Course(
        department_id=data.get('department_id'),
        name=data.get('name'),
        code=data.get('code'),
        duration_years=data.get('duration_years', 4)
    )
    db.session.add(course)
    db.session.commit()
    return jsonify(course.to_dict()), 201


@admin_bp.route('/classes', methods=['GET'])
def get_classes():
    dept_id = request.args.get('department_id')
    query = ClassModel.query
    if dept_id:
        query = query.filter_by(department_id=dept_id)
    classes = query.all()
    return jsonify([c.to_dict() for c in classes]), 200


@admin_bp.route('/classes', methods=['POST'])
@role_required('admin')
def create_class():
    data = request.get_json() or {}
    c = ClassModel(
        department_id=data.get('department_id'),
        name=data.get('name'),
        academic_year=data.get('academic_year', '2025-2026'),
        semester=data.get('semester', 1),
        division=data.get('division', 'A')
    )
    db.session.add(c)
    db.session.commit()
    return jsonify(c.to_dict()), 201


@admin_bp.route('/subjects', methods=['GET'])
def get_subjects():
    dept_id = request.args.get('department_id')
    query = Subject.query
    if dept_id:
        query = query.filter_by(department_id=dept_id)
    subjects = query.all()
    return jsonify([s.to_dict() for s in subjects]), 200


@admin_bp.route('/subjects', methods=['POST'])
@role_required('admin')
def create_subject():
    data = request.get_json() or {}
    sub = Subject(
        department_id=data.get('department_id'),
        name=data.get('name'),
        code=data.get('code'),
        semester=data.get('semester', 1),
        credits=data.get('credits', 3)
    )
    db.session.add(sub)
    db.session.commit()
    return jsonify(sub.to_dict()), 201


# ----------------- Teacher Assignment to Subjects & Classes ----------------- #
@admin_bp.route('/teacher-assignments', methods=['GET'])
@role_required('admin')
def get_teacher_assignments():
    assignments = TeacherSubjectAssignment.query.all()
    return jsonify([a.to_dict() for a in assignments]), 200


@admin_bp.route('/teacher-assignments', methods=['POST'])
@role_required('admin')
def assign_teacher():
    admin_id = int(get_jwt_identity())
    data = request.get_json() or {}
    teacher_id = data.get('teacher_id')
    subject_id = data.get('subject_id')
    class_id = data.get('class_id')
    
    if not (teacher_id and subject_id and class_id):
        return jsonify({'error': 'Teacher, Subject, and Class are all required'}), 400
        
    # Check duplicate
    existing = TeacherSubjectAssignment.query.filter_by(
        teacher_id=teacher_id, subject_id=subject_id, class_id=class_id
    ).first()
    if existing:
        return jsonify({'error': 'Assignment already exists'}), 400
        
    assignment = TeacherSubjectAssignment(
        teacher_id=teacher_id,
        subject_id=subject_id,
        class_id=class_id,
        academic_year=data.get('academic_year', '2025-2026')
    )
    db.session.add(assignment)
    db.session.commit()
    log_audit(admin_id, 'ASSIGN_TEACHER', 'teacher_subject_assignment', assignment.id, f"Assigned teacher {teacher_id} to subject {subject_id}")
    return jsonify(assignment.to_dict()), 201


@admin_bp.route('/teacher-assignments/<int:assign_id>', methods=['DELETE'])
@role_required('admin')
def delete_teacher_assignment(assign_id):
    assign = TeacherSubjectAssignment.query.get_or_404(assign_id)
    db.session.delete(assign)
    db.session.commit()
    return jsonify({'message': 'Assignment deleted successfully'}), 200


# ----------------- Audit Logs & College-Wide Reports ----------------- #
@admin_bp.route('/audit-logs', methods=['GET'])
@role_required('admin')
def get_audit_logs():
    logs = AuditLog.query.order_by(AuditLog.id.desc()).limit(100).all()
    return jsonify([l.to_dict() for l in logs]), 200


@admin_bp.route('/reports/academic', methods=['GET'])
@role_required('admin')
def get_academic_report():
    # Performance summary across classes
    classes = ClassModel.query.all()
    report = []
    for c in classes:
        student_count = c.students.count()
        # Find attendance sessions for this class
        sessions = AttendanceSession.query.filter_by(class_id=c.id).all()
        session_ids = [s.id for s in sessions]
        
        tot_records = AttendanceRecord.query.filter(AttendanceRecord.session_id.in_(session_ids)).count() if session_ids else 0
        pres_records = AttendanceRecord.query.filter(AttendanceRecord.session_id.in_(session_ids), AttendanceRecord.status == 'present').count() if session_ids else 0
        att_pct = round((pres_records / tot_records * 100), 1) if tot_records > 0 else 0
        
        report.append({
            'class_id': c.id,
            'class_name': c.name,
            'department_name': c.department.name if c.department else '',
            'student_count': student_count,
            'total_sessions': len(sessions),
            'attendance_percentage': att_pct
        })
    return jsonify(report), 200


# ----------------- Fee Structure Management ----------------- #
@admin_bp.route('/fee-structures', methods=['GET'])
@role_required('admin')
def get_fee_structures():
    dept_id = request.args.get('department_id')
    academic_year = request.args.get('academic_year')
    category = request.args.get('category')
    
    query = FeeStructure.query
    if dept_id:
        query = query.filter_by(department_id=dept_id)
    if academic_year:
        query = query.filter_by(academic_year=academic_year)
    if category:
        query = query.filter_by(category=category)
        
    structures = query.order_by(FeeStructure.id.desc()).all()
    return jsonify([f.to_dict() for f in structures]), 200


@admin_bp.route('/fee-structures', methods=['POST'])
@role_required('admin')
def create_fee_structure():
    admin_id = int(get_jwt_identity())
    data = request.get_json() or {}
    
    title = data.get('title', '').strip()
    academic_year = data.get('academic_year', '2025-2026')
    year_level = data.get('year_level', 'First Year (FE)')
    category = data.get('category', 'Open / General')
    department_id = data.get('department_id') or None
    
    if not title:
        return jsonify({'error': 'Title is required for the fee structure'}), 400
        
    tuition = float(data.get('tuition_fee') or 0.0)
    development = float(data.get('development_fee') or 0.0)
    exam = float(data.get('exam_fee') or 0.0)
    other = float(data.get('other_fee') or 0.0)
    
    due_date = None
    if data.get('due_date'):
        try:
            due_date = datetime.fromisoformat(str(data['due_date']).replace('Z', '+00:00'))
        except Exception:
            pass
            
    fee = FeeStructure(
        title=title,
        academic_year=academic_year,
        year_level=year_level,
        category=category,
        department_id=department_id,
        tuition_fee=tuition,
        development_fee=development,
        exam_fee=exam,
        other_fee=other,
        due_date=due_date,
        description=data.get('description'),
        bank_account_details=data.get('bank_account_details'),
        is_active=data.get('is_active', True)
    )
    fee.calculate_total()
    
    db.session.add(fee)
    db.session.commit()
    
    log_audit(admin_id, 'CREATE_FEE_STRUCTURE', 'fee_structure', fee.id, f"Created fee structure: {title} (Total: ₹{fee.total_amount:,.2f})")
    
    # Broadcast notification to department / college students
    notify_students = data.get('notify_students', True)
    if notify_students:
        stu_query = StudentProfile.query
        if department_id:
            stu_query = stu_query.filter_by(department_id=department_id)
        students = stu_query.all()
        for s in students:
            create_notification(
                s.user_id,
                f"New Fee Structure Published: {title}",
                f"Institutional fee structure of ₹{fee.total_amount:,.0f} has been announced for {academic_year} ({category}).",
                type="info",
                link="/student/fees"
            )
            
    return jsonify({'message': 'Fee structure posted successfully', 'fee_structure': fee.to_dict()}), 201


@admin_bp.route('/fee-structures/<int:fee_id>', methods=['PUT'])
@role_required('admin')
def update_fee_structure(fee_id):
    admin_id = int(get_jwt_identity())
    fee = FeeStructure.query.get_or_404(fee_id)
    data = request.get_json() or {}
    
    if 'title' in data and data['title']:
        fee.title = data['title'].strip()
    if 'academic_year' in data:
        fee.academic_year = data['academic_year']
    if 'year_level' in data:
        fee.year_level = data['year_level']
    if 'category' in data:
        fee.category = data['category']
    if 'department_id' in data:
        fee.department_id = data['department_id'] or None
    if 'tuition_fee' in data:
        fee.tuition_fee = float(data['tuition_fee'] or 0.0)
    if 'development_fee' in data:
        fee.development_fee = float(data['development_fee'] or 0.0)
    if 'exam_fee' in data:
        fee.exam_fee = float(data['exam_fee'] or 0.0)
    if 'other_fee' in data:
        fee.other_fee = float(data['other_fee'] or 0.0)
    if 'description' in data:
        fee.description = data['description']
    if 'bank_account_details' in data:
        fee.bank_account_details = data['bank_account_details']
    if 'is_active' in data:
        fee.is_active = bool(data['is_active'])
    if 'due_date' in data and data['due_date']:
        try:
            fee.due_date = datetime.fromisoformat(str(data['due_date']).replace('Z', '+00:00'))
        except Exception:
            pass
            
    fee.calculate_total()
    db.session.commit()
    log_audit(admin_id, 'UPDATE_FEE_STRUCTURE', 'fee_structure', fee.id, f"Updated fee structure: {fee.title}")
    
    return jsonify({'message': 'Fee structure updated successfully', 'fee_structure': fee.to_dict()}), 200


@admin_bp.route('/fee-structures/<int:fee_id>', methods=['DELETE'])
@role_required('admin')
def delete_fee_structure(fee_id):
    admin_id = int(get_jwt_identity())
    fee = FeeStructure.query.get_or_404(fee_id)
    title = fee.title
    db.session.delete(fee)
    db.session.commit()
    log_audit(admin_id, 'DELETE_FEE_STRUCTURE', 'fee_structure', fee_id, f"Deleted fee structure: {title}")
    return jsonify({'message': 'Fee structure deleted successfully'}), 200

