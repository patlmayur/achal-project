from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from datetime import datetime
from models import db, User, StudentProfile, TeacherProfile, ClassModel
from utils import log_audit

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    full_name = data.get('full_name', '').strip()
    role = data.get('role', 'student').lower()
    
    if not email or not password or not full_name:
        return jsonify({'error': 'Full name, email, and password are required'}), 400
        
    if role not in ['admin', 'teacher', 'student']:
        return jsonify({'error': 'Invalid role specified'}), 400
        
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'User with this email already exists'}), 400
        
    user = User(
        email=email,
        full_name=full_name,
        role=role,
        is_active=True
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()
    
    # Profile creation
    if role == 'student':
        roll_no = data.get('roll_number') or f"STU{user.id:04d}"
        class_id = data.get('class_id')
        class_obj = ClassModel.query.get(int(class_id)) if class_id else None
        profile = StudentProfile(
            user_id=user.id,
            roll_number=roll_no,
            department_id=class_obj.department_id if class_obj else data.get('department_id'),
            class_id=class_obj.id if class_obj else class_id,
            academic_year=class_obj.academic_year if class_obj else data.get('academic_year', '2025-2026'),
            semester=class_obj.semester if class_obj else data.get('semester', 1),
            division=class_obj.division if class_obj else data.get('division', 'A')
        )
        profile.calculate_completion()
        db.session.add(profile)
    elif role == 'teacher':
        emp_id = data.get('employee_id') or f"EMP{user.id:03d}"
        profile = TeacherProfile(
            user_id=user.id,
            employee_id=emp_id,
            department_id=data.get('department_id'),
            designation=data.get('designation', 'Assistant Professor')
        )
        db.session.add(profile)
        
    db.session.commit()
    log_audit(user.id, 'USER_REGISTER', 'user', user.id, f"Registered new {role}: {email}")
    
    token = create_access_token(identity=str(user.id))
    return jsonify({
        'message': 'Registration successful',
        'token': token,
        'user': user.to_dict()
    }), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    
    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400
        
    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({'error': 'Invalid email or password'}), 401
        
    if not user.is_active:
        return jsonify({'error': 'Account has been deactivated. Please contact administrator.'}), 403
        
    token = create_access_token(identity=str(user.id))
    log_audit(user.id, 'USER_LOGIN', 'user', user.id, f"Logged in from {request.remote_addr}")
    
    return jsonify({
        'token': token,
        'user': user.to_dict()
    }), 200


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_current_user():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify({'user': user.to_dict()}), 200


@auth_bp.route('/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
        
    data = request.get_json() or {}
    if 'full_name' in data and data['full_name'].strip():
        user.full_name = data['full_name'].strip()
        
    if user.role == 'student' and user.student_profile:
        sp = user.student_profile
        sp.prn = data.get('prn', sp.prn)
        sp.mobile_number = data.get('mobile_number', sp.mobile_number)
        sp.college_email = data.get('college_email', sp.college_email)
        sp.permanent_address = data.get('permanent_address', sp.permanent_address)
        sp.current_address = data.get('current_address', sp.current_address)
        sp.parent_name = data.get('parent_name', sp.parent_name)
        sp.parent_contact = data.get('parent_contact', sp.parent_contact)
        sp.gender = data.get('gender', sp.gender)
        sp.photo_url = data.get('photo_url', sp.photo_url)
        sp.signature_url = data.get('signature_url', sp.signature_url)
        
        dob_str = data.get('dob')
        if dob_str:
            try:
                sp.dob = datetime.strptime(dob_str, '%Y-%m-%d').date()
            except ValueError:
                pass
                
        sp.calculate_completion()
        
    elif user.role == 'teacher' and user.teacher_profile:
        tp = user.teacher_profile
        tp.designation = data.get('designation', tp.designation)
        tp.qualification = data.get('qualification', tp.qualification)
        tp.mobile_number = data.get('mobile_number', tp.mobile_number)
        tp.cabin_office = data.get('cabin_office', tp.cabin_office)
        tp.photo_url = data.get('photo_url', tp.photo_url)
        
    db.session.commit()
    log_audit(user.id, 'PROFILE_UPDATE', 'user', user.id, 'Updated profile information')
    return jsonify({'message': 'Profile updated successfully', 'user': user.to_dict()}), 200
