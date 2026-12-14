import os
import uuid
from datetime import datetime, timezone
from functools import wraps
from flask import request, jsonify, current_app
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request
from werkzeug.utils import secure_filename
from models import db, User, AuditLog, Notification

def get_utc_now():
    return datetime.now(timezone.utc)

def role_required(*allowed_roles):
    """Decorator to enforce role-based access control."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user_id = get_jwt_identity()
            user = User.query.get(user_id)
            if not user or not user.is_active:
                return jsonify({'error': 'Unauthorized or inactive user'}), 403
            if user.role not in allowed_roles:
                return jsonify({'error': f'Access forbidden: requires one of {allowed_roles}'}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator

def allowed_file(filename):
    if '.' not in filename:
        return False
    ext = filename.rsplit('.', 1)[1].lower()
    return ext in current_app.config['ALLOWED_EXTENSIONS']

def save_uploaded_file(file, subfolder=''):
    if not file or file.filename == '':
        return None
    if not allowed_file(file.filename):
        raise ValueError("Invalid file format. Only PDF, DOC, and DOCX files are permitted.")
        
    raw_ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else ''
    safe_name = secure_filename(file.filename)
    if not safe_name or '.' not in safe_name:
        safe_name = f"document_{uuid.uuid4().hex[:8]}.{raw_ext}"
    ext = raw_ext or (safe_name.rsplit('.', 1)[1].lower() if '.' in safe_name else 'pdf')
    original_name = file.filename if file.filename else safe_name
    unique_name = f"{uuid.uuid4().hex}_{safe_name}"
    
    target_dir = os.path.join(current_app.config['UPLOAD_FOLDER'], subfolder)
    os.makedirs(target_dir, exist_ok=True)
    
    file_path = os.path.join(target_dir, unique_name)
    file.save(file_path)
    
    file_size = os.path.getsize(file_path)
    if file_size > current_app.config['MAX_CONTENT_LENGTH']:
        os.remove(file_path)
        raise ValueError("File exceeds maximum allowed size of 20 MB.")
        
    return {
        'file_name': unique_name,
        'original_name': original_name,
        'file_path': file_path,
        'file_size': file_size,
        'file_type': ext
    }

def log_audit(user_id, action, entity_type, entity_id=None, details=None):
    try:
        ip = request.remote_addr if request else '127.0.0.1'
        log = AuditLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
            ip_address=ip
        )
        db.session.add(log)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"[Audit Log Error] {e}")

def create_notification(user_id, title, message, type='info', link=None):
    try:
        notif = Notification(
            user_id=user_id,
            title=title,
            message=message,
            type=type,
            link=link
        )
        db.session.add(notif)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"[Notification Error] {e}")


def send_otp_email(to_email, otp_code, full_name='', purpose='register'):
    """Send 6-digit OTP via SMTP if configured; otherwise fall back to dev console/response mode."""
    import smtplib
    from email.message import EmailMessage

    smtp_host = current_app.config.get('SMTP_HOST', '').strip()
    smtp_port = int(current_app.config.get('SMTP_PORT', 587))
    smtp_user = current_app.config.get('SMTP_USER', '').strip()
    smtp_password = current_app.config.get('SMTP_PASSWORD', '').strip()
    smtp_from = current_app.config.get('SMTP_FROM', smtp_user or 'noreply@mayurdemoclg.edu.in')

    subject_map = {
        'register': 'Verify Your Email - Mayur Demo Clg ERP OTP',
        'login': 'Login Verification Code - Mayur Demo Clg ERP',
        'reset': 'Password Reset OTP - Mayur Demo Clg ERP'
    }
    subject = subject_map.get(purpose, 'Verification OTP - Mayur Demo Clg ERP')
    greeting = f"Hello {full_name}," if full_name else "Hello,"
    body = (
        f"{greeting}\n\n"
        f"Your 6-digit verification OTP is: {otp_code}\n"
        f"This code is valid for 10 minutes. Do not share this code with anyone.\n\n"
        f"- Mayur Demo College ERP Portal"
    )

    if smtp_host and smtp_user and smtp_password:
        try:
            msg = EmailMessage()
            msg['Subject'] = subject
            msg['From'] = smtp_from
            msg['To'] = to_email
            msg.set_content(body)

            if smtp_port == 465:
                with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=10) as server:
                    server.login(smtp_user, smtp_password)
                    server.send_message(msg)
            else:
                with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
                    server.starttls()
                    server.login(smtp_user, smtp_password)
                    server.send_message(msg)

            return {'sent': True, 'mode': 'smtp'}
        except Exception as exc:
            print(f"[SMTP Warning] Failed to send email to {to_email}: {exc}")
            return {'sent': False, 'mode': 'dev', 'dev_otp': otp_code, 'smtp_error': str(exc)}

    print(f"[DEV OTP] Purpose={purpose} | To={to_email} | OTP={otp_code}")
    return {'sent': False, 'mode': 'dev', 'dev_otp': otp_code}


_FIREBASE_CERTS_CACHE = {'certs': None, 'fetched_at': 0}


def verify_firebase_id_token(id_token, project_id='mayur-demo-clg'):
    """Verify a Firebase ID token against Google's public x509 certificates."""
    import json
    import time
    import urllib.request
    import jwt
    from cryptography.x509 import load_pem_x509_certificate

    if not id_token:
        raise ValueError('Missing Firebase ID token')

    header = jwt.get_unverified_header(id_token)
    kid = header.get('kid')
    if not kid:
        raise ValueError('Invalid Firebase token header (missing kid)')

    now_ts = time.time()
    certs = _FIREBASE_CERTS_CACHE.get('certs')
    if not certs or (now_ts - _FIREBASE_CERTS_CACHE.get('fetched_at', 0)) > 3600 or kid not in certs:
        url = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
        with urllib.request.urlopen(url, timeout=10) as resp:
            certs = json.loads(resp.read().decode('utf-8'))
        _FIREBASE_CERTS_CACHE['certs'] = certs
        _FIREBASE_CERTS_CACHE['fetched_at'] = now_ts

    pem_cert = certs.get(kid)
    if not pem_cert:
        raise ValueError('Unable to find matching Firebase signing certificate')

    public_key = load_pem_x509_certificate(pem_cert.encode('utf-8')).public_key()
    decoded = jwt.decode(
        id_token,
        public_key,
        algorithms=['RS256'],
        audience=project_id,
        issuer=f'https://securetoken.google.com/{project_id}'
    )
    if not decoded.get('sub'):
        raise ValueError('Invalid Firebase token subject')
    return decoded
