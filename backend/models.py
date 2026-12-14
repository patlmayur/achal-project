from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()

def get_utc_now():
    return datetime.now(timezone.utc)


def format_iso_utc(dt):
    if not dt:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()

class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.Enum('admin', 'teacher', 'student', name='user_roles'), nullable=False)
    full_name = db.Column(db.String(150), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    is_email_verified = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    updated_at = db.Column(db.DateTime, default=get_utc_now, onupdate=get_utc_now)
    
    student_profile = db.relationship('StudentProfile', backref='user', uselist=False, cascade='all, delete-orphan')
    teacher_profile = db.relationship('TeacherProfile', backref='user', uselist=False, cascade='all, delete-orphan')
    notifications = db.relationship('Notification', backref='user', cascade='all, delete-orphan')
    audit_logs = db.relationship('AuditLog', backref='user', lazy='dynamic')
    
    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
        
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)
        
    def to_dict(self):
        data = {
            'id': self.id,
            'email': self.email,
            'role': self.role,
            'full_name': self.full_name,
            'is_active': self.is_active,
            'is_email_verified': True if self.is_email_verified is None else bool(self.is_email_verified),
            'created_at': format_iso_utc(self.created_at)
        }
        if self.role == 'student' and self.student_profile:
            data['student_profile'] = self.student_profile.to_dict()
        elif self.role == 'teacher' and self.teacher_profile:
            data['teacher_profile'] = self.teacher_profile.to_dict()
        return data


class Department(db.Model):
    __tablename__ = 'departments'
    
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, nullable=False)
    code = db.Column(db.String(20), unique=True, nullable=False)
    description = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    courses = db.relationship('Course', backref='department', lazy='dynamic')
    classes = db.relationship('ClassModel', backref='department', lazy='dynamic')
    subjects = db.relationship('Subject', backref='department', lazy='dynamic')
    teachers = db.relationship('TeacherProfile', backref='department', lazy='dynamic')
    students = db.relationship('StudentProfile', backref='department', lazy='dynamic')
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'code': self.code,
            'description': self.description,
            'courses_count': self.courses.count(),
            'classes_count': self.classes.count(),
            'subjects_count': self.subjects.count()
        }


class Course(db.Model):
    __tablename__ = 'courses'
    
    id = db.Column(db.Integer, primary_key=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='CASCADE'), nullable=False)
    name = db.Column(db.String(150), nullable=False)
    code = db.Column(db.String(30), unique=True, nullable=False)
    duration_years = db.Column(db.Integer, default=4)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    def to_dict(self):
        return {
            'id': self.id,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'name': self.name,
            'code': self.code,
            'duration_years': self.duration_years
        }


class ClassModel(db.Model):
    __tablename__ = 'classes'
    
    id = db.Column(db.Integer, primary_key=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='CASCADE'), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    academic_year = db.Column(db.String(20), nullable=False) # e.g. "2025-2026"
    semester = db.Column(db.Integer, nullable=False)         # e.g. 5
    division = db.Column(db.String(10), nullable=False)         # e.g. "A"
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    students = db.relationship('StudentProfile', backref='current_class', lazy='dynamic')
    teacher_assignments = db.relationship('TeacherSubjectAssignment', backref='class_obj', lazy='dynamic')

    def get_year_info(self):
        import re
        name_upper = (self.name or '').upper()
        if re.search(r'\b(1ST\s+YEAR|FIRST\s+YEAR|FY|FE)\b', name_upper):
            return 'FY', '1st Year (FY)'
        if re.search(r'\b(2ND\s+YEAR|SECOND\s+YEAR|SY|SE)\b', name_upper):
            return 'SY', '2nd Year (SY)'
        if re.search(r'\b(3RD\s+YEAR|THIRD\s+YEAR|TY|TE)\b', name_upper):
            return 'TY', '3rd Year (TY)'
        if re.search(r'\b(4TH\s+YEAR|FOURTH\s+YEAR|FINAL\s+YEAR|BE)\b', name_upper):
            return 'BE', '4th Year (BE)'

        sem = self.semester or 1
        if sem <= 2:
            return 'FY', '1st Year (FY)'
        if sem <= 4:
            return 'SY', '2nd Year (SY)'
        if sem <= 6:
            return 'TY', '3rd Year (TY)'
        return 'BE', '4th Year (BE)'

    def to_dict(self):
        year_code, year_label = self.get_year_info()
        return {
            'id': self.id,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'name': self.name,
            'academic_year': self.academic_year,
            'semester': self.semester,
            'division': self.division,
            'year_code': year_code,
            'year_label': year_label,
            'student_count': self.students.count()
        }


class Subject(db.Model):
    __tablename__ = 'subjects'
    
    id = db.Column(db.Integer, primary_key=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='CASCADE'), nullable=False)
    name = db.Column(db.String(150), nullable=False)
    code = db.Column(db.String(30), unique=True, nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    credits = db.Column(db.Integer, default=3)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    assignments = db.relationship('Assignment', backref='subject', lazy='dynamic')
    quizzes = db.relationship('Quiz', backref='subject', lazy='dynamic')
    teacher_assignments = db.relationship('TeacherSubjectAssignment', backref='subject', lazy='dynamic')
    
    def to_dict(self):
        return {
            'id': self.id,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'name': self.name,
            'code': self.code,
            'semester': self.semester,
            'credits': self.credits
        }


class TeacherProfile(db.Model):
    __tablename__ = 'teacher_profiles'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False)
    employee_id = db.Column(db.String(50), unique=True, nullable=False)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='SET NULL'), nullable=True)
    designation = db.Column(db.String(100), default='Assistant Professor')
    qualification = db.Column(db.String(150), nullable=True)
    mobile_number = db.Column(db.String(20), nullable=True)
    cabin_office = db.Column(db.String(100), nullable=True)
    photo_url = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    assignments = db.relationship('TeacherSubjectAssignment', backref='teacher', lazy='dynamic')
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'employee_id': self.employee_id,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'designation': self.designation,
            'qualification': self.qualification,
            'mobile_number': self.mobile_number,
            'cabin_office': self.cabin_office,
            'photo_url': self.photo_url
        }


class TeacherSubjectAssignment(db.Model):
    __tablename__ = 'teacher_subject_assignments'
    
    id = db.Column(db.Integer, primary_key=True)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id', ondelete='CASCADE'), nullable=False)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id', ondelete='CASCADE'), nullable=False)
    class_id = db.Column(db.Integer, db.ForeignKey('classes.id', ondelete='CASCADE'), nullable=False)
    academic_year = db.Column(db.String(20), default='2025-2026')
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    def to_dict(self):
        year_code, year_label = self.class_obj.get_year_info() if self.class_obj else (None, None)
        return {
            'id': self.id,
            'teacher_id': self.teacher_id,
            'teacher_name': self.teacher.user.full_name if self.teacher and self.teacher.user else None,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'subject_code': self.subject.code if self.subject else None,
            'class_id': self.class_id,
            'class_name': self.class_obj.name if self.class_obj else None,
            'year_code': year_code,
            'year_label': year_label,
            'academic_year': self.academic_year
        }


class StudentProfile(db.Model):
    __tablename__ = 'student_profiles'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False)
    roll_number = db.Column(db.String(50), unique=True, nullable=False)
    prn = db.Column(db.String(50), unique=True, nullable=True) # Permanent Registration Number
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='SET NULL'), nullable=True)
    class_id = db.Column(db.Integer, db.ForeignKey('classes.id', ondelete='SET NULL'), nullable=True)
    academic_year = db.Column(db.String(20), default='2025-2026')
    semester = db.Column(db.Integer, default=1)
    division = db.Column(db.String(10), default='A')
    admission_year = db.Column(db.Integer, default=2023)
    dob = db.Column(db.Date, nullable=True)
    gender = db.Column(db.String(20), nullable=True)
    mobile_number = db.Column(db.String(20), nullable=True)
    college_email = db.Column(db.String(120), nullable=True)
    permanent_address = db.Column(db.Text, nullable=True)
    current_address = db.Column(db.Text, nullable=True)
    parent_name = db.Column(db.String(150), nullable=True)
    parent_contact = db.Column(db.String(20), nullable=True)
    photo_url = db.Column(db.String(255), nullable=True)
    signature_url = db.Column(db.String(255), nullable=True)
    completion_pct = db.Column(db.Float, default=0.0)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    updated_at = db.Column(db.DateTime, default=get_utc_now, onupdate=get_utc_now)
    
    def calculate_completion(self):
        fields = [
            self.roll_number, self.prn, self.department_id, self.class_id,
            self.academic_year, self.semester, self.division, self.admission_year,
            self.dob, self.gender, self.mobile_number, self.college_email,
            self.permanent_address, self.current_address, self.parent_name,
            self.parent_contact, self.photo_url, self.signature_url
        ]
        completed = sum(1 for f in fields if f is not None and str(f).strip() != '')
        self.completion_pct = round((completed / len(fields)) * 100, 1)
        return self.completion_pct

    def to_dict(self):
        year_code, year_label = (
            self.current_class.get_year_info()
            if self.current_class
            else (
                ('FY', '1st Year (FY)') if (self.semester or 1) <= 2 else
                ('SY', '2nd Year (SY)') if (self.semester or 1) <= 4 else
                ('TY', '3rd Year (TY)') if (self.semester or 1) <= 6 else
                ('BE', '4th Year (BE)')
            )
        )
        return {
            'id': self.id,
            'user_id': self.user_id,
            'full_name': self.user.full_name if self.user else '',
            'email': self.user.email if self.user else '',
            'roll_number': self.roll_number,
            'prn': self.prn,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'class_id': self.class_id,
            'class_name': self.current_class.name if self.current_class else None,
            'year_code': year_code,
            'year_label': year_label,
            'academic_year': self.academic_year,
            'semester': self.semester,
            'division': self.division,
            'admission_year': self.admission_year,
            'dob': self.dob.strftime('%Y-%m-%d') if self.dob else None,
            'gender': self.gender,
            'mobile_number': self.mobile_number,
            'college_email': self.college_email,
            'permanent_address': self.permanent_address,
            'current_address': self.current_address,
            'parent_name': self.parent_name,
            'parent_contact': self.parent_contact,
            'photo_url': self.photo_url,
            'signature_url': self.signature_url,
            'completion_pct': self.completion_pct
        }


class Enrollment(db.Model):
    __tablename__ = 'enrollments'
    
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id', ondelete='CASCADE'), nullable=False)
    class_id = db.Column(db.Integer, db.ForeignKey('classes.id', ondelete='CASCADE'), nullable=False)
    academic_year = db.Column(db.String(20), nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    status = db.Column(db.String(20), default='active') # active, completed, dropped
    created_at = db.Column(db.DateTime, default=get_utc_now)


class AttendanceSession(db.Model):
    __tablename__ = 'attendance_sessions'
    
    id = db.Column(db.Integer, primary_key=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id', ondelete='CASCADE'), nullable=False)
    class_id = db.Column(db.Integer, db.ForeignKey('classes.id', ondelete='CASCADE'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id', ondelete='CASCADE'), nullable=False)
    lecture_date = db.Column(db.Date, nullable=False, index=True)
    start_time = db.Column(db.String(10), nullable=True) # e.g. "09:00"
    end_time = db.Column(db.String(10), nullable=True)   # e.g. "10:00"
    session_type = db.Column(db.String(30), default='Theory') # Theory, Practical, Tutorial
    topic = db.Column(db.String(200), nullable=True)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    records = db.relationship('AttendanceRecord', backref='session', cascade='all, delete-orphan')
    subject = db.relationship('Subject')
    class_obj = db.relationship('ClassModel')
    teacher = db.relationship('TeacherProfile')
    
    def to_dict(self):
        present_count = sum(1 for r in self.records if r.status == 'present')
        total_count = len(self.records)
        return {
            'id': self.id,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'subject_code': self.subject.code if self.subject else None,
            'class_id': self.class_id,
            'class_name': self.class_obj.name if self.class_obj else None,
            'teacher_id': self.teacher_id,
            'teacher_name': self.teacher.user.full_name if self.teacher and self.teacher.user else None,
            'lecture_date': self.lecture_date.strftime('%Y-%m-%d') if self.lecture_date else None,
            'start_time': self.start_time,
            'end_time': self.end_time,
            'session_type': self.session_type,
            'topic': self.topic,
            'total_students': total_count,
            'present_count': present_count,
            'attendance_rate': round((present_count / total_count * 100), 1) if total_count > 0 else 0
        }


class AttendanceRecord(db.Model):
    __tablename__ = 'attendance_records'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('attendance_sessions.id', ondelete='CASCADE'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id', ondelete='CASCADE'), nullable=False)
    status = db.Column(db.Enum('present', 'absent', 'leave', name='attendance_status'), nullable=False, default='present')
    remarks = db.Column(db.String(255), nullable=True)
    marked_at = db.Column(db.DateTime, default=get_utc_now)
    updated_at = db.Column(db.DateTime, default=get_utc_now, onupdate=get_utc_now)
    
    student = db.relationship('StudentProfile')
    
    __table_args__ = (
        db.UniqueConstraint('session_id', 'student_id', name='uq_session_student'),
    )
    
    def to_dict(self):
        return {
            'id': self.id,
            'session_id': self.session_id,
            'student_id': self.student_id,
            'student_name': self.student.user.full_name if self.student and self.student.user else None,
            'roll_number': self.student.roll_number if self.student else None,
            'status': self.status,
            'remarks': self.remarks,
            'marked_at': self.marked_at.isoformat() if self.marked_at else None
        }


class Quiz(db.Model):
    __tablename__ = 'quizzes'
    
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id', ondelete='CASCADE'), nullable=False)
    class_id = db.Column(db.Integer, db.ForeignKey('classes.id', ondelete='CASCADE'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id', ondelete='CASCADE'), nullable=False)
    duration_minutes = db.Column(db.Integer, default=30)
    total_marks = db.Column(db.Integer, default=20)
    start_time = db.Column(db.DateTime, nullable=True)
    deadline = db.Column(db.DateTime, nullable=False)
    is_published = db.Column(db.Boolean, default=False)
    show_answers = db.Column(db.Boolean, default=True) # allow students to view answers after submission
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    questions = db.relationship('QuizQuestion', backref='quiz', cascade='all, delete-orphan', order_by='QuizQuestion.order_num')
    attempts = db.relationship('QuizAttempt', backref='quiz', cascade='all, delete-orphan')
    class_obj = db.relationship('ClassModel')
    teacher = db.relationship('TeacherProfile')
    
    def to_dict(self, include_questions=False):
        data = {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'class_id': self.class_id,
            'class_name': self.class_obj.name if self.class_obj else None,
            'teacher_name': self.teacher.user.full_name if self.teacher and self.teacher.user else None,
            'duration_minutes': self.duration_minutes,
            'total_marks': self.total_marks,
            'start_time': format_iso_utc(self.start_time),
            'deadline': format_iso_utc(self.deadline),
            'is_published': self.is_published,
            'show_answers': self.show_answers,
            'question_count': len(self.questions),
            'attempt_count': sum(1 for a in self.attempts if a.status in ('submitted', 'graded')),
            'total_warnings': sum((a.warning_count or 0) for a in self.attempts if a.status in ('in_progress', 'submitted', 'graded')),
            'flagged_attempts_count': sum(1 for a in self.attempts if (a.warning_count or 0) > 0),
            'created_at': format_iso_utc(self.created_at)
        }
        if include_questions:
            data['questions'] = [q.to_dict() for q in self.questions]
        return data


class QuizQuestion(db.Model):
    __tablename__ = 'quiz_questions'
    
    id = db.Column(db.Integer, primary_key=True)
    quiz_id = db.Column(db.Integer, db.ForeignKey('quizzes.id', ondelete='CASCADE'), nullable=False)
    question_text = db.Column(db.Text, nullable=False)
    question_type = db.Column(db.String(20), default='mcq') # mcq, true_false, short_answer
    marks = db.Column(db.Integer, default=1)
    order_num = db.Column(db.Integer, default=1)
    
    options = db.relationship('QuizOption', backref='question', cascade='all, delete-orphan', order_by='QuizOption.order_num')
    
    def to_dict(self, include_answer=False):
        return {
            'id': self.id,
            'quiz_id': self.quiz_id,
            'question_text': self.question_text,
            'question_type': self.question_type,
            'marks': self.marks,
            'order_num': self.order_num,
            'options': [opt.to_dict(include_answer=include_answer) for opt in self.options]
        }


class QuizOption(db.Model):
    __tablename__ = 'quiz_options'
    
    id = db.Column(db.Integer, primary_key=True)
    question_id = db.Column(db.Integer, db.ForeignKey('quiz_questions.id', ondelete='CASCADE'), nullable=False)
    option_text = db.Column(db.Text, nullable=False)
    is_correct = db.Column(db.Boolean, default=False)
    order_num = db.Column(db.Integer, default=1)
    
    def to_dict(self, include_answer=False):
        data = {
            'id': self.id,
            'question_id': self.question_id,
            'option_text': self.option_text,
            'order_num': self.order_num
        }
        if include_answer:
            data['is_correct'] = self.is_correct
        return data


class QuizAttempt(db.Model):
    __tablename__ = 'quiz_attempts'
    
    id = db.Column(db.Integer, primary_key=True)
    quiz_id = db.Column(db.Integer, db.ForeignKey('quizzes.id', ondelete='CASCADE'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id', ondelete='CASCADE'), nullable=False)
    start_time = db.Column(db.DateTime, default=get_utc_now)
    submit_time = db.Column(db.DateTime, nullable=True)
    score = db.Column(db.Float, default=0.0)
    total_marks = db.Column(db.Integer, default=0)
    status = db.Column(db.String(20), default='submitted') # in_progress, submitted, graded
    feedback = db.Column(db.Text, nullable=True)
    camera_verified = db.Column(db.Boolean, default=False)
    warning_count = db.Column(db.Integer, default=0)
    proctoring_logs = db.Column(db.Text, nullable=True)
    
    answers = db.relationship('QuizAnswer', backref='attempt', cascade='all, delete-orphan')
    student = db.relationship('StudentProfile')
    
    def get_proctoring_logs_list(self):
        if not self.proctoring_logs:
            return []
        try:
            import json
            parsed = json.loads(self.proctoring_logs)
            return parsed if isinstance(parsed, list) else []
        except Exception:
            return []

    def to_dict(self, include_answers=False):
        data = {
            'id': self.id,
            'quiz_id': self.quiz_id,
            'quiz_title': self.quiz.title if self.quiz else None,
            'subject_name': self.quiz.subject.name if self.quiz and self.quiz.subject else None,
            'student_id': self.student_id,
            'student_name': self.student.user.full_name if self.student and self.student.user else None,
            'student_photo': self.student.photo_url if self.student else None,
            'roll_number': self.student.roll_number if self.student else None,
            'start_time': format_iso_utc(self.start_time),
            'submit_time': format_iso_utc(self.submit_time),
            'score': self.score,
            'total_marks': self.total_marks,
            'percentage': round((self.score / self.total_marks * 100), 1) if self.total_marks > 0 else 0,
            'status': self.status,
            'feedback': self.feedback,
            'camera_verified': bool(self.camera_verified),
            'warning_count': int(self.warning_count or 0),
            'proctoring_logs': self.get_proctoring_logs_list()
        }
        if include_answers:
            data['answers'] = [ans.to_dict() for ans in self.answers]
        return data


class QuizAnswer(db.Model):
    __tablename__ = 'quiz_answers'
    
    id = db.Column(db.Integer, primary_key=True)
    attempt_id = db.Column(db.Integer, db.ForeignKey('quiz_attempts.id', ondelete='CASCADE'), nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey('quiz_questions.id', ondelete='CASCADE'), nullable=False)
    selected_option_id = db.Column(db.Integer, db.ForeignKey('quiz_options.id', ondelete='SET NULL'), nullable=True)
    answer_text = db.Column(db.Text, nullable=True)
    is_correct = db.Column(db.Boolean, default=False)
    marks_awarded = db.Column(db.Float, default=0.0)
    
    question = db.relationship('QuizQuestion')
    selected_option = db.relationship('QuizOption')
    
    def to_dict(self):
        return {
            'id': self.id,
            'attempt_id': self.attempt_id,
            'question_id': self.question_id,
            'question_text': self.question.question_text if self.question else None,
            'selected_option_id': self.selected_option_id,
            'selected_option_text': self.selected_option.option_text if self.selected_option else None,
            'answer_text': self.answer_text,
            'is_correct': self.is_correct,
            'marks_awarded': self.marks_awarded
        }


class Assignment(db.Model):
    __tablename__ = 'assignments'
    
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    instructions = db.Column(db.Text, nullable=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id', ondelete='CASCADE'), nullable=False)
    class_id = db.Column(db.Integer, db.ForeignKey('classes.id', ondelete='CASCADE'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id', ondelete='CASCADE'), nullable=False)
    type = db.Column(db.Enum('assignment', 'experiment', name='work_types'), default='assignment')
    max_marks = db.Column(db.Integer, default=25)
    submission_start = db.Column(db.DateTime, nullable=True)
    due_date = db.Column(db.DateTime, nullable=False)
    is_published = db.Column(db.Boolean, default=True)
    is_archived = db.Column(db.Boolean, default=False)
    allow_resubmission = db.Column(db.Boolean, default=True)
    show_marks_to_student = db.Column(db.Boolean, default=True)
    show_remark_to_student = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    attachments = db.relationship('AssignmentAttachment', backref='assignment', cascade='all, delete-orphan')
    submissions = db.relationship('Submission', backref='assignment', cascade='all, delete-orphan')
    class_obj = db.relationship('ClassModel')
    teacher = db.relationship('TeacherProfile')
    
    def to_dict(self, student_id=None):
        show_marks = True if self.show_marks_to_student is None else bool(self.show_marks_to_student)
        show_remark = True if self.show_remark_to_student is None else bool(self.show_remark_to_student)
        data = {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'instructions': self.instructions,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'subject_code': self.subject.code if self.subject and self.subject.code else 'CS-301',
            'class_id': self.class_id,
            'class_name': self.class_obj.name if self.class_obj else None,
            'year_code': self.class_obj.get_year_info()[0] if self.class_obj else None,
            'year_label': self.class_obj.get_year_info()[1] if self.class_obj else None,
            'teacher_name': self.teacher.user.full_name if self.teacher and self.teacher.user else None,
            'type': self.type,
            'max_marks': self.max_marks,
            'submission_start': format_iso_utc(self.submission_start),
            'due_date': format_iso_utc(self.due_date),
            'is_published': self.is_published,
            'is_archived': self.is_archived,
            'allow_resubmission': self.allow_resubmission,
            'show_marks_to_student': show_marks,
            'show_remark_to_student': show_remark,
            'attachments': [att.to_dict() for att in self.attachments],
            'submission_count': len(self.submissions),
            'created_at': format_iso_utc(self.created_at)
        }
        if student_id:
            sub = next((s for s in self.submissions if s.student_id == student_id), None)
            if sub:
                sub_dict = sub.to_dict()
                if not show_marks:
                    sub_dict['marks_obtained'] = None
                if not show_remark:
                    sub_dict['feedback'] = None
                data['my_submission'] = sub_dict
            else:
                data['my_submission'] = None
        return data


class AssignmentAttachment(db.Model):
    __tablename__ = 'assignment_attachments'
    
    id = db.Column(db.Integer, primary_key=True)
    assignment_id = db.Column(db.Integer, db.ForeignKey('assignments.id', ondelete='CASCADE'), nullable=False)
    file_name = db.Column(db.String(255), nullable=False) # stored unique filename
    original_name = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_size = db.Column(db.Integer, nullable=False) # bytes
    file_type = db.Column(db.String(50), nullable=False) # pdf, doc, docx
    uploaded_at = db.Column(db.DateTime, default=get_utc_now)
    
    def to_dict(self):
        return {
            'id': self.id,
            'assignment_id': self.assignment_id,
            'original_name': self.original_name,
            'file_size': self.file_size,
            'file_type': self.file_type,
            'file_name': self.file_name,
            'uploaded_at': self.uploaded_at.isoformat() if self.uploaded_at else None
        }


class Submission(db.Model):
    __tablename__ = 'submissions'
    
    id = db.Column(db.Integer, primary_key=True)
    assignment_id = db.Column(db.Integer, db.ForeignKey('assignments.id', ondelete='CASCADE'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id', ondelete='CASCADE'), nullable=False)
    status = db.Column(db.Enum('pending', 'submitted', 'late', 'graded', name='submission_status'), default='submitted')
    submitted_at = db.Column(db.DateTime, default=get_utc_now)
    marks_obtained = db.Column(db.Float, nullable=True)
    feedback = db.Column(db.Text, nullable=True)
    graded_by = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id', ondelete='SET NULL'), nullable=True)
    graded_at = db.Column(db.DateTime, nullable=True)
    
    files = db.relationship('SubmissionFile', backref='submission', cascade='all, delete-orphan')
    student = db.relationship('StudentProfile')
    grader = db.relationship('TeacherProfile')
    
    def to_dict(self):
        return {
            'id': self.id,
            'assignment_id': self.assignment_id,
            'assignment_title': self.assignment.title if self.assignment else None,
            'assignment_type': self.assignment.type if self.assignment else None,
            'max_marks': self.assignment.max_marks if self.assignment else None,
            'class_id': self.assignment.class_id if self.assignment else None,
            'class_name': self.assignment.class_obj.name if self.assignment and self.assignment.class_obj else None,
            'subject_name': self.assignment.subject.name if self.assignment and self.assignment.subject else None,
            'subject_code': self.assignment.subject.code if self.assignment and self.assignment.subject else None,
            'student_id': self.student_id,
            'student_name': self.student.user.full_name if self.student and self.student.user else None,
            'student_email': self.student.user.email if self.student and self.student.user else None,
            'student_photo': self.student.photo_url if self.student else None,
            'roll_number': self.student.roll_number if self.student else None,
            'status': self.status,
            'submitted_at': format_iso_utc(self.submitted_at),
            'marks_obtained': self.marks_obtained,
            'feedback': self.feedback,
            'graded_by': self.grader.user.full_name if self.grader and self.grader.user else None,
            'graded_at': self.graded_at.isoformat() if self.graded_at else None,
            'files': [f.to_dict() for f in self.files]
        }


class SubmissionFile(db.Model):
    __tablename__ = 'submission_files'
    
    id = db.Column(db.Integer, primary_key=True)
    submission_id = db.Column(db.Integer, db.ForeignKey('submissions.id', ondelete='CASCADE'), nullable=False)
    file_name = db.Column(db.String(255), nullable=False)
    original_name = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    file_type = db.Column(db.String(50), nullable=False)
    uploaded_at = db.Column(db.DateTime, default=get_utc_now)
    
    def to_dict(self):
        return {
            'id': self.id,
            'submission_id': self.submission_id,
            'original_name': self.original_name,
            'file_size': self.file_size,
            'file_type': self.file_type,
            'file_name': self.file_name,
            'uploaded_at': self.uploaded_at.isoformat() if self.uploaded_at else None
        }


class Grade(db.Model):
    __tablename__ = 'grades'
    
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id', ondelete='CASCADE'), nullable=False)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id', ondelete='CASCADE'), nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    component_type = db.Column(db.String(50), nullable=False) # 'quiz', 'assignment', 'experiment', 'midterm', 'final'
    component_id = db.Column(db.Integer, nullable=True)
    score = db.Column(db.Float, nullable=False)
    max_score = db.Column(db.Float, nullable=False)
    grade_letter = db.Column(db.String(5), nullable=True) # A+, A, B, etc.
    remarks = db.Column(db.String(255), nullable=True)
    recorded_at = db.Column(db.DateTime, default=get_utc_now)
    
    student = db.relationship('StudentProfile')
    subject = db.relationship('Subject')
    
    def to_dict(self):
        return {
            'id': self.id,
            'student_id': self.student_id,
            'student_name': self.student.user.full_name if self.student and self.student.user else None,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'semester': self.semester,
            'component_type': self.component_type,
            'score': self.score,
            'max_score': self.max_score,
            'percentage': round((self.score / self.max_score * 100), 1) if self.max_score > 0 else 0,
            'grade_letter': self.grade_letter,
            'remarks': self.remarks,
            'recorded_at': self.recorded_at.isoformat() if self.recorded_at else None
        }


class Notification(db.Model):
    __tablename__ = 'notifications'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False)
    type = db.Column(db.String(50), default='info') # info, warning, success, assignment, quiz, attendance
    link = db.Column(db.String(255), nullable=True)
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'message': self.message,
            'type': self.type,
            'link': self.link,
            'is_read': self.is_read,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    action = db.Column(db.String(100), nullable=False) # e.g. "MARK_ATTENDANCE", "UPDATE_GRADE", "CREATE_QUIZ"
    entity_type = db.Column(db.String(50), nullable=False) # e.g. "attendance", "submission", "user"
    entity_id = db.Column(db.Integer, nullable=True)
    details = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(50), nullable=True)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'user_name': self.user.full_name if self.user else 'System',
            'user_role': self.user.role if self.user else None,
            'action': self.action,
            'entity_type': self.entity_type,
            'entity_id': self.entity_id,
            'details': self.details,
            'ip_address': self.ip_address,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class FeeStructure(db.Model):
    __tablename__ = 'fee_structures'
    
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    academic_year = db.Column(db.String(20), nullable=False, default='2025-2026')
    year_level = db.Column(db.String(50), nullable=False, default='First Year (FE)')
    category = db.Column(db.String(50), nullable=False, default='Open / General')
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id', ondelete='SET NULL'), nullable=True)
    tuition_fee = db.Column(db.Float, default=0.0)
    development_fee = db.Column(db.Float, default=0.0)
    exam_fee = db.Column(db.Float, default=0.0)
    other_fee = db.Column(db.Float, default=0.0)
    total_amount = db.Column(db.Float, nullable=False, default=0.0)
    due_date = db.Column(db.DateTime, nullable=True)
    description = db.Column(db.Text, nullable=True)
    bank_account_details = db.Column(db.Text, nullable=True)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=get_utc_now)
    
    department = db.relationship('Department', backref=db.backref('fee_structures', lazy='dynamic'))
    
    def calculate_total(self):
        self.total_amount = float(self.tuition_fee or 0) + float(self.development_fee or 0) + float(self.exam_fee or 0) + float(self.other_fee or 0)
        return self.total_amount
        
    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'academic_year': self.academic_year,
            'year_level': self.year_level,
            'category': self.category,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else 'All Departments',
            'department_code': self.department.code if self.department else 'ALL',
            'tuition_fee': self.tuition_fee,
            'development_fee': self.development_fee,
            'exam_fee': self.exam_fee,
            'other_fee': self.other_fee,
            'total_amount': self.total_amount,
            'due_date': format_iso_utc(self.due_date),
            'description': self.description,
            'bank_account_details': self.bank_account_details,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class EmailOTP(db.Model):
    __tablename__ = 'email_otps'

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), nullable=False, index=True)
    otp_hash = db.Column(db.String(255), nullable=False)
    purpose = db.Column(db.String(30), default='register')  # register, login, reset
    expires_at = db.Column(db.DateTime, nullable=False)
    attempts = db.Column(db.Integer, default=0)
    is_used = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=get_utc_now)

