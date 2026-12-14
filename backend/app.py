import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import Config
from models import db

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    
    # Setup database URI (MySQL with fallback)
    app.config['SQLALCHEMY_DATABASE_URI'] = Config.get_database_uri()
    
    # Ensure upload directory exists
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'assignment_materials'), exist_ok=True)
    os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'student_submissions'), exist_ok=True)
    os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'profile_pictures'), exist_ok=True)
    os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'student_signatures'), exist_ok=True)
    
    # Initialize extensions
    db.init_app(app)
    with app.app_context():
        try:
            from sqlalchemy import inspect, text
            inspector = inspect(db.engine)
            if 'assignments' in inspector.get_table_names():
                cols = {c['name'] for c in inspector.get_columns('assignments')}
                if 'show_marks_to_student' not in cols:
                    db.session.execute(text('ALTER TABLE assignments ADD COLUMN show_marks_to_student BOOLEAN DEFAULT 1'))
                if 'show_remark_to_student' not in cols:
                    db.session.execute(text('ALTER TABLE assignments ADD COLUMN show_remark_to_student BOOLEAN DEFAULT 1'))
                if 'submission_start' not in cols:
                    db.session.execute(text('ALTER TABLE assignments ADD COLUMN submission_start DATETIME'))
            if 'users' in inspector.get_table_names():
                u_cols = {c['name'] for c in inspector.get_columns('users')}
                if 'is_email_verified' not in u_cols:
                    db.session.execute(text('ALTER TABLE users ADD COLUMN is_email_verified BOOLEAN DEFAULT 1'))
            if 'quiz_attempts' in inspector.get_table_names():
                qa_cols = {c['name'] for c in inspector.get_columns('quiz_attempts')}
                if 'camera_verified' not in qa_cols:
                    db.session.execute(text('ALTER TABLE quiz_attempts ADD COLUMN camera_verified BOOLEAN DEFAULT 0'))
                if 'warning_count' not in qa_cols:
                    db.session.execute(text('ALTER TABLE quiz_attempts ADD COLUMN warning_count INTEGER DEFAULT 0'))
                if 'proctoring_logs' not in qa_cols:
                    db.session.execute(text('ALTER TABLE quiz_attempts ADD COLUMN proctoring_logs TEXT'))
            db.create_all()
            db.session.commit()
        except Exception as exc:
            db.session.rollback()
            print(f"[Schema Check Notice] {exc}")
    CORS(app, resources={r"/api/*": {"origins": "*"}}, supports_credentials=True)
    jwt = JWTManager(app)
    
    @jwt.invalid_token_loader
    def invalid_token_callback(reason):
        return jsonify({'error': 'Invalid token signature', 'message': reason}), 401

    @jwt.unauthorized_loader
    def unauthorized_callback(reason):
        return jsonify({'error': 'Authorization token is missing', 'message': reason}), 401

    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return jsonify({'error': 'Token has expired', 'message': 'Please login again'}), 401
    
    # Register blueprints
    from routes.auth_routes import auth_bp
    from routes.admin_routes import admin_bp
    from routes.attendance_routes import attendance_bp
    from routes.quiz_routes import quiz_bp
    from routes.assignment_routes import assignment_bp
    from routes.student_routes import student_bp
    from routes.teacher_routes import teacher_bp
    from routes.notification_routes import notif_bp
    
    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(attendance_bp)
    app.register_blueprint(quiz_bp)
    app.register_blueprint(assignment_bp)
    app.register_blueprint(student_bp)
    app.register_blueprint(teacher_bp)
    app.register_blueprint(notif_bp)
    
    @app.route('/api/health', methods=['GET'])
    def health_check():
        return jsonify({
            'status': 'healthy',
            'system': 'College Attendance & Academic Management System API',
            'version': '1.0.0'
        }), 200

    return app

app = create_app()

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    port = int(os.getenv('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
