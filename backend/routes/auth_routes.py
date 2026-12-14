import secrets
from datetime import datetime, timedelta, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from models import db, User, StudentProfile, TeacherProfile, ClassModel, EmailOTP
from utils import log_audit, send_otp_email, get_utc_now, verify_firebase_id_token

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


def _issue_otp(email, purpose='register', full_name=''):
    """Invalidate older unused OTPs for (email, purpose) and send a new 6-digit OTP."""
    EmailOTP.query.filter_by(email=email, purpose=purpose, is_used=False).update({'is_used': True})
    otp_code = f"{secrets.randbelow(900000) + 100000}"
    record = EmailOTP(
        email=email,
        otp_hash=generate_password_hash(otp_code),
        purpose=purpose,
        expires_at=get_utc_now() + timedelta(minutes=10),
        attempts=0,
        is_used=False
    )
    db.session.add(record)
    db.session.commit()
    return send_otp_email(email, otp_code, full_name=full_name, purpose=purpose)


def _verify_otp_record(email, otp_code, purpose='register'):
    """Validate OTP code for (email, purpose). Returns (is_valid, error_message)."""
    record = (
        EmailOTP.query.filter_by(email=email, purpose=purpose, is_used=False)
        .order_by(EmailOTP.id.desc())
        .first()
    )
    if not record:
        return False, 'No active OTP found. Please request a new OTP.'

    now = datetime.now(timezone.utc)
    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if now > expires_at:
        record.is_used = True
        db.session.commit()
        return False, 'OTP has expired. Please request a new OTP.'

    if (record.attempts or 0) >= 5:
        record.is_used = True
        db.session.commit()
        return False, 'Too many invalid attempts. Please request a new OTP.'

    if not check_password_hash(record.otp_hash, str(otp_code or '').strip()):
        record.attempts = (record.attempts or 0) + 1
        db.session.commit()
        remaining = max(0, 5 - record.attempts)
        return False, f'Invalid OTP code. {remaining} attempt(s) remaining.'

    record.is_used = True
    db.session.commit()
    return True, None


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    full_name = data.get('full_name', '').strip()
    role = data.get('role', 'student').strip().lower()

    if not email or '@' not in email or not password or not full_name:
        return jsonify({'error': 'Full name, valid email address, and password are required'}), 400

    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters long'}), 400

    if role not in ['student', 'teacher']:
        return jsonify({'error': 'Self-registration is available for Student and Teacher roles'}), 400

    existing_user = User.query.filter_by(email=email).first()
    if existing_user and existing_user.is_email_verified:
        return jsonify({'error': 'An account with this email already exists. Please sign in.'}), 400

    if existing_user and not existing_user.is_email_verified:
        user = existing_user
        user.full_name = full_name
        user.role = role
        user.set_password(password)
        user.is_active = True
    else:
        user = User(
            email=email,
            full_name=full_name,
            role=role,
            is_active=True,
            is_email_verified=False
        )
        user.set_password(password)
        db.session.add(user)
        db.session.flush()

    if role == 'student':
        roll_no = (data.get('roll_number') or '').strip() or f"STU{user.id:04d}"
        # Prevent duplicate roll number crash on another user
        roll_owner = StudentProfile.query.filter_by(roll_number=roll_no).first()
        if roll_owner and roll_owner.user_id != user.id:
            db.session.rollback()
            return jsonify({'error': f'Roll number "{roll_no}" is already registered to another student'}), 400

        class_id = data.get('class_id')
        class_obj = ClassModel.query.get(int(class_id)) if class_id else None
        profile = user.student_profile
        if not profile:
            profile = StudentProfile(user_id=user.id, roll_number=roll_no)
            db.session.add(profile)
        profile.roll_number = roll_no
        profile.department_id = class_obj.department_id if class_obj else data.get('department_id')
        profile.class_id = class_obj.id if class_obj else class_id
        profile.academic_year = class_obj.academic_year if class_obj else data.get('academic_year', '2025-2026')
        profile.semester = class_obj.semester if class_obj else data.get('semester', 1)
        profile.division = class_obj.division if class_obj else data.get('division', 'A')
        profile.mobile_number = data.get('mobile_number', profile.mobile_number)
        profile.college_email = email
        profile.calculate_completion()
    elif role == 'teacher':
        emp_id = (data.get('employee_id') or '').strip() or f"EMP{user.id:03d}"
        emp_owner = TeacherProfile.query.filter_by(employee_id=emp_id).first()
        if emp_owner and emp_owner.user_id != user.id:
            db.session.rollback()
            return jsonify({'error': f'Employee ID "{emp_id}" is already registered'}), 400

        profile = user.teacher_profile
        if not profile:
            profile = TeacherProfile(user_id=user.id, employee_id=emp_id)
            db.session.add(profile)
        profile.employee_id = emp_id
        profile.department_id = data.get('department_id')
        profile.designation = data.get('designation', 'Assistant Professor')
        profile.mobile_number = data.get('mobile_number', profile.mobile_number)

    db.session.commit()
    mail_result = _issue_otp(email, purpose='register', full_name=full_name)
    log_audit(user.id, 'USER_REGISTER_OTP', 'user', user.id, f"Initiated OTP verification for {role}: {email}")

    payload = {
        'message': (
            f'A 6-digit verification OTP has been sent to {email}.'
            if mail_result.get('sent')
            else f'Verification OTP generated for {email}. Enter the OTP below to verify your account.'
        ),
        'requires_otp': True,
        'email': email,
        'delivery_mode': mail_result.get('mode', 'dev')
    }
    if mail_result.get('dev_otp'):
        payload['dev_otp'] = mail_result['dev_otp']
    return jsonify(payload), 201


@auth_bp.route('/verify-otp', methods=['POST'])
def verify_otp():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    otp = str(data.get('otp', '')).strip()
    purpose = data.get('purpose', 'register')

    if not email or not otp:
        return jsonify({'error': 'Email and 6-digit OTP are required'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': 'No account found for this email'}), 404

    ok, err = _verify_otp_record(email, otp, purpose=purpose)
    if not ok:
        return jsonify({'error': err}), 400

    user.is_email_verified = True
    db.session.commit()
    log_audit(user.id, 'EMAIL_OTP_VERIFIED', 'user', user.id, f"Verified email via OTP ({purpose})")

    return jsonify({
        'message': 'Email verified successfully! You can now log in with your email and password.',
        'verified': True,
        'email': email
    }), 200


@auth_bp.route('/resend-otp', methods=['POST'])
def resend_otp():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    purpose = data.get('purpose', 'register')

    if not email:
        return jsonify({'error': 'Email address is required'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': 'No account found for this email'}), 404

    if purpose == 'register' and user.is_email_verified:
        return jsonify({'error': 'This email is already verified. Please sign in.'}), 400

    mail_result = _issue_otp(email, purpose=purpose, full_name=user.full_name)
    payload = {
        'message': (
            f'A new 6-digit OTP has been sent to {email}.'
            if mail_result.get('sent')
            else f'New verification OTP generated for {email}.'
        ),
        'email': email,
        'delivery_mode': mail_result.get('mode', 'dev')
    }
    if mail_result.get('dev_otp'):
        payload['dev_otp'] = mail_result['dev_otp']
    return jsonify(payload), 200


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({
            'error': 'No account found for this email. Please create an account on the left and verify with OTP first.',
            'not_registered': True
        }), 401

    if not user.check_password(password):
        return jsonify({'error': 'Incorrect password. Try again, or use "Sign in with Email OTP" / "Forgot password?".'}), 401

    if not user.is_active:
        return jsonify({'error': 'Account has been deactivated. Please contact administrator.'}), 403

    if user.is_email_verified is False:
        mail_result = _issue_otp(email, purpose='register', full_name=user.full_name)
        payload = {
            'error': 'Your email is not verified yet. Please enter the 6-digit OTP sent to your email.',
            'requires_otp': True,
            'email': email,
            'delivery_mode': mail_result.get('mode', 'dev')
        }
        if mail_result.get('dev_otp'):
            payload['dev_otp'] = mail_result['dev_otp']
        return jsonify(payload), 403

    token = create_access_token(identity=str(user.id))
    log_audit(user.id, 'USER_LOGIN', 'user', user.id, f"Logged in from {request.remote_addr}")

    return jsonify({
        'token': token,
        'user': user.to_dict()
    }), 200


@auth_bp.route('/login-otp/send', methods=['POST'])
def send_login_otp():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    if not email or '@' not in email:
        return jsonify({'error': 'Please enter a valid email address'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({
            'error': 'No account found for this email. Please create an account first.',
            'not_registered': True
        }), 404

    if not user.is_active:
        return jsonify({'error': 'Account has been deactivated. Please contact administrator.'}), 403

    mail_result = _issue_otp(email, purpose='login', full_name=user.full_name)
    payload = {
        'message': (
            f'A 6-digit login OTP has been sent to {email}.'
            if mail_result.get('sent')
            else f'Login OTP generated for {email}. Enter the 6-digit OTP to sign in.'
        ),
        'email': email,
        'delivery_mode': mail_result.get('mode', 'dev')
    }
    if mail_result.get('dev_otp'):
        payload['dev_otp'] = mail_result['dev_otp']
    return jsonify(payload), 200


@auth_bp.route('/login-otp/verify', methods=['POST'])
def verify_login_otp():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    otp = str(data.get('otp', '')).strip()

    if not email or not otp:
        return jsonify({'error': 'Email and 6-digit OTP are required'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': 'No account found for this email'}), 404

    if not user.is_active:
        return jsonify({'error': 'Account has been deactivated. Please contact administrator.'}), 403

    ok, err = _verify_otp_record(email, otp, purpose='login')
    if not ok:
        return jsonify({'error': err}), 400

    user.is_email_verified = True
    db.session.commit()

    token = create_access_token(identity=str(user.id))
    log_audit(user.id, 'USER_LOGIN_OTP', 'user', user.id, f"Logged in via Email OTP from {request.remote_addr}")

    return jsonify({
        'token': token,
        'user': user.to_dict()
    }), 200


@auth_bp.route('/firebase', methods=['POST'])
def firebase_auth():
    """Verify a Firebase ID token, sync user/profile in DB, and issue a portal JWT once email is verified."""
    data = request.get_json() or {}
    id_token = data.get('id_token')
    mode = data.get('mode', 'login')

    if not id_token:
        return jsonify({'error': 'Firebase ID token is required'}), 400

    try:
        claims = verify_firebase_id_token(id_token)
    except Exception as exc:
        return jsonify({'error': f'Firebase authentication verification failed: {str(exc)}'}), 401

    email = (claims.get('email') or '').strip().lower()
    if not email:
        return jsonify({'error': 'Firebase account does not contain an email address'}), 400

    email_verified = bool(claims.get('email_verified'))
    full_name = (data.get('full_name') or claims.get('name') or email.split('@')[0]).strip()
    role = (data.get('role') or 'student').strip().lower()
    if role not in ['student', 'teacher']:
        role = 'student'

    user = User.query.filter_by(email=email).first()
    if not user:
        user = User(
            email=email,
            full_name=full_name,
            role=role,
            is_active=True,
            is_email_verified=email_verified
        )
        user.set_password(secrets.token_urlsafe(32))
        db.session.add(user)
        db.session.flush()
    else:
        if not user.is_active:
            return jsonify({'error': 'Account has been deactivated. Please contact administrator.'}), 403
        if email_verified:
            user.is_email_verified = True
        if mode == 'register' and data.get('full_name'):
            user.full_name = full_name

    # Ensure matching StudentProfile or TeacherProfile exists
    if user.role == 'student' and not user.student_profile:
        roll_no = (data.get('roll_number') or '').strip() or f"STU{user.id:04d}"
        roll_owner = StudentProfile.query.filter_by(roll_number=roll_no).first()
        if roll_owner and roll_owner.user_id != user.id:
            db.session.rollback()
            return jsonify({'error': f'Roll number "{roll_no}" is already registered to another student'}), 400

        class_id = data.get('class_id')
        class_obj = ClassModel.query.get(int(class_id)) if class_id else ClassModel.query.first()
        sp = StudentProfile(
            user_id=user.id,
            roll_number=roll_no,
            department_id=class_obj.department_id if class_obj else data.get('department_id'),
            class_id=class_obj.id if class_obj else class_id,
            academic_year=class_obj.academic_year if class_obj else '2025-2026',
            semester=class_obj.semester if class_obj else 1,
            division=class_obj.division if class_obj else 'A',
            mobile_number=(data.get('mobile_number') or '').strip() or None,
            college_email=email
        )
        sp.calculate_completion()
        db.session.add(sp)
    elif user.role == 'teacher' and not user.teacher_profile:
        emp_id = (data.get('employee_id') or '').strip() or f"EMP{user.id:03d}"
        emp_owner = TeacherProfile.query.filter_by(employee_id=emp_id).first()
        if emp_owner and emp_owner.user_id != user.id:
            db.session.rollback()
            return jsonify({'error': f'Employee ID "{emp_id}" is already registered'}), 400
        tp = TeacherProfile(
            user_id=user.id,
            employee_id=emp_id,
            department_id=data.get('department_id'),
            designation='Assistant Professor',
            mobile_number=(data.get('mobile_number') or '').strip() or None
        )
        db.session.add(tp)

    db.session.commit()

    if not email_verified:
        return jsonify({
            'error': f'Verification email sent to {email}. Please click the verification link in your inbox, then verify & sign in.',
            'requires_verification': True,
            'email': email
        }), 403

    token = create_access_token(identity=str(user.id))
    log_audit(user.id, 'USER_LOGIN_FIREBASE', 'user', user.id, f"Authenticated via Firebase ({email})")

    return jsonify({
        'token': token,
        'user': user.to_dict()
    }), 200


@auth_bp.route('/forgot-password/send-otp', methods=['POST'])
def forgot_password_send_otp():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    if not email:
        return jsonify({'error': 'Email address is required'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': 'No account registered with this email address'}), 404

    mail_result = _issue_otp(email, purpose='reset', full_name=user.full_name)
    payload = {
        'message': (
            f'A password reset OTP has been sent to {email}.'
            if mail_result.get('sent')
            else f'Password reset OTP generated for {email}.'
        ),
        'email': email,
        'delivery_mode': mail_result.get('mode', 'dev')
    }
    if mail_result.get('dev_otp'):
        payload['dev_otp'] = mail_result['dev_otp']
    return jsonify(payload), 200


@auth_bp.route('/forgot-password/reset', methods=['POST'])
def forgot_password_reset():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    otp = str(data.get('otp', '')).strip()
    new_password = data.get('new_password', '')

    if not email or not otp or len(new_password) < 6:
        return jsonify({'error': 'Email, valid OTP, and new password (min 6 chars) are required'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': 'Account not found'}), 404

    ok, err = _verify_otp_record(email, otp, purpose='reset')
    if not ok:
        return jsonify({'error': err}), 400

    user.set_password(new_password)
    user.is_email_verified = True
    db.session.commit()
    log_audit(user.id, 'PASSWORD_RESET_OTP', 'user', user.id, 'Reset password via email OTP')

    return jsonify({'message': 'Password reset successfully! You can now sign in with your new password.'}), 200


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
