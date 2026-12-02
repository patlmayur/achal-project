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
