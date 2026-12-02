import os
from datetime import datetime, date, timedelta, timezone
from app import create_app
from models import (
    db, User, Department, Course, ClassModel, Subject,
    TeacherProfile, StudentProfile, TeacherSubjectAssignment,
    AttendanceSession, AttendanceRecord, Quiz, QuizQuestion, QuizOption,
    QuizAttempt, QuizAnswer, Assignment, AssignmentAttachment,
    Submission, SubmissionFile, Notification, AuditLog, get_utc_now
)

app = create_app()

def seed_database():
    with app.app_context():
        print("[Database] Creating all tables if not exist...")
        db.create_all()
        
        # Check if already seeded
        if User.query.filter_by(email='admin@college.edu').first():
            print("[Database] Admin user already exists. Skipping seed.")
            return

        print("[Database] Seeding fresh data...")

        # 1. Departments
        dept_cse = Department(name='Computer Science & Engineering', code='CSE', description='Department of Computer Science and Engineering')
        dept_it = Department(name='Information Technology', code='IT', description='Department of Information Technology')
        dept_extc = Department(name='Electronics & Telecommunication', code='EXTC', description='Department of Electronics & Telecom Engineering')
        db.session.add_all([dept_cse, dept_it, dept_extc])
        db.session.flush()

        # 2. Courses
        course_cse = Course(department_id=dept_cse.id, name='B.Tech Computer Science & Engineering', code='BTECH-CSE', duration_years=4)
        course_it = Course(department_id=dept_it.id, name='B.Tech Information Technology', code='BTECH-IT', duration_years=4)
        db.session.add_all([course_cse, course_it])
        db.session.flush()

        # 3. Classes
        class_cse_a = ClassModel(department_id=dept_cse.id, name='CSE 3rd Year - Div A', academic_year='2025-2026', semester=5, division='A')
        class_cse_b = ClassModel(department_id=dept_cse.id, name='CSE 3rd Year - Div B', academic_year='2025-2026', semester=5, division='B')
        class_it_a = ClassModel(department_id=dept_it.id, name='IT 3rd Year - Div A', academic_year='2025-2026', semester=5, division='A')
        db.session.add_all([class_cse_a, class_cse_b, class_it_a])
        db.session.flush()

        # 4. Subjects
        sub_dbms = Subject(department_id=dept_cse.id, name='Database Management Systems', code='CS501', semester=5, credits=4)
        sub_dsa = Subject(department_id=dept_cse.id, name='Data Structures & Algorithms', code='CS502', semester=5, credits=4)
        sub_cn = Subject(department_id=dept_cse.id, name='Computer Networks', code='CS503', semester=5, credits=3)
        sub_os = Subject(department_id=dept_cse.id, name='Operating Systems', code='CS504', semester=5, credits=3)
        db.session.add_all([sub_dbms, sub_dsa, sub_cn, sub_os])
        db.session.flush()

        # 5. Users: Admin
        admin_user = User(email='admin@college.edu', full_name='Dr. Rajesh Kulkarni (Principal & Admin)', role='admin', is_active=True)
        admin_user.set_password('Admin@123')
        db.session.add(admin_user)

        # Teachers
        t1_user = User(email='teacher.sharma@college.edu', full_name='Prof. Vikram Sharma', role='teacher', is_active=True)
        t1_user.set_password('Teacher@123')
        db.session.add(t1_user)
        db.session.flush()

        t1_profile = TeacherProfile(
            user_id=t1_user.id,
            employee_id='EMP-CSE-101',
            department_id=dept_cse.id,
            designation='Associate Professor & HOD',
            qualification='Ph.D. in Computer Engineering, M.Tech CSE',
            mobile_number='+91 98230 11223',
            cabin_office='Cabin 304, Academic Block A',
            photo_url='https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
        )
        db.session.add(t1_profile)

        t2_user = User(email='teacher.patel@college.edu', full_name='Prof. Neha Patel', role='teacher', is_active=True)
        t2_user.set_password('Teacher@123')
        db.session.add(t2_user)
        db.session.flush()

        t2_profile = TeacherProfile(
            user_id=t2_user.id,
            employee_id='EMP-CSE-102',
            department_id=dept_cse.id,
            designation='Assistant Professor',
            qualification='M.Tech in Software Engineering',
            mobile_number='+91 98450 33445',
            cabin_office='Cabin 208, Academic Block A',
            photo_url='https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
        )
        db.session.add(t2_profile)
        db.session.flush()

        # 6. Assign Teachers to Subjects & Classes
        assign1 = TeacherSubjectAssignment(teacher_id=t1_profile.id, subject_id=sub_dbms.id, class_id=class_cse_a.id, academic_year='2025-2026')
        assign2 = TeacherSubjectAssignment(teacher_id=t2_profile.id, subject_id=sub_dsa.id, class_id=class_cse_a.id, academic_year='2025-2026')
        assign3 = TeacherSubjectAssignment(teacher_id=t1_profile.id, subject_id=sub_cn.id, class_id=class_cse_a.id, academic_year='2025-2026')
        db.session.add_all([assign1, assign2, assign3])

        # 7. Students
        students_info = [
            {
                'email': 'student.aarav@college.edu',
                'name': 'Aarav Mehta',
                'roll': 'CSE-2023-01',
                'prn': 'PRN2023001845',
                'dob': date(2004, 5, 14),
                'gender': 'Male',
                'mobile': '+91 91234 56789',
                'address': 'Flat 402, Green Meadows, MG Road, Pune',
                'parent': 'Sanjay Mehta',
                'parent_ph': '+91 98111 22334'
            },
            {
                'email': 'student.priya@college.edu',
                'name': 'Priya Deshmukh',
                'roll': 'CSE-2023-02',
                'prn': 'PRN2023001846',
                'dob': date(2004, 9, 22),
                'gender': 'Female',
                'mobile': '+91 92345 67890',
                'address': 'Row House 12, Blossom Residency, Baner, Pune',
                'parent': 'Sunil Deshmukh',
                'parent_ph': '+91 98222 33445'
            },
            {
                'email': 'student.rohit@college.edu',
                'name': 'Rohit Verma',
                'roll': 'CSE-2023-03',
                'prn': 'PRN2023001847',
                'dob': date(2003, 12, 5),
                'gender': 'Male',
                'mobile': '+91 93456 78901',
                'address': 'Plot 77, Silver Oaks, Kothrud, Pune',
                'parent': 'Anil Verma',
                'parent_ph': '+91 98333 44556'
            },
            {
                'email': 'student.ananya@college.edu',
                'name': 'Ananya Joshi',
                'roll': 'CSE-2023-04',
                'prn': 'PRN2023001848',
                'dob': date(2004, 3, 19),
                'gender': 'Female',
                'mobile': '+91 94567 89012',
                'address': 'Building B-3, Tech Paradise, Hinjewadi, Pune',
                'parent': 'Milind Joshi',
                'parent_ph': '+91 98444 55667'
            }
        ]

        student_profiles = []
        for s in students_info:
            u = User(email=s['email'], full_name=s['name'], role='student', is_active=True)
            u.set_password('Student@123')
            db.session.add(u)
            db.session.flush()

            sp = StudentProfile(
                user_id=u.id,
                roll_number=s['roll'],
                prn=s['prn'],
                department_id=dept_cse.id,
                class_id=class_cse_a.id,
                academic_year='2025-2026',
                semester=5,
                division='A',
                admission_year=2023,
                dob=s['dob'],
                gender=s['gender'],
                mobile_number=s['mobile'],
                college_email=s['email'],
                permanent_address=s['address'],
                current_address=s['address'],
                parent_name=s['parent'],
                parent_contact=s['parent_ph']
            )
            sp.calculate_completion()
            db.session.add(sp)
            student_profiles.append(sp)

        db.session.flush()

        # 8. Attendance Sessions & Records
        # Generate 10 lecture sessions over past 2 weeks
        base_date = date.today() - timedelta(days=14)
        for i in range(10):
            lec_date = base_date + timedelta(days=i)
            if lec_date.weekday() >= 5: # skip weekends
                continue
            
            sub = sub_dbms if i % 2 == 0 else sub_dsa
            teacher = t1_profile if i % 2 == 0 else t2_profile
            sess = AttendanceSession(
                subject_id=sub.id,
                class_id=class_cse_a.id,
                teacher_id=teacher.id,
                lecture_date=lec_date,
                start_time='10:00',
                end_time='11:00',
                session_type='Theory',
                topic=f"Unit {1 + (i//3)}: Architectural Patterns and Implementation Part {i+1}"
            )
            db.session.add(sess)
            db.session.flush()

            for idx, sp in enumerate(student_profiles):
                # Make Rohit (idx=2) have low attendance (absent most times)
                if idx == 2 and i % 3 != 0:
                    status = 'absent'
                elif idx == 1 and i == 2:
                    status = 'leave'
                else:
                    status = 'present'

                rec = AttendanceRecord(
                    session_id=sess.id,
                    student_id=sp.id,
                    status=status,
                    remarks='Standard lecture attendance'
                )
                db.session.add(rec)

        # 9. Quizzes
        quiz1 = Quiz(
            title='DBMS Mid-Term MCQ Quiz: Relational Algebra & SQL',
            description='Test your understanding of relational model, normalization (1NF-BCNF), and SQL indexing techniques.',
            subject_id=sub_dbms.id,
            class_id=class_cse_a.id,
            teacher_id=t1_profile.id,
            duration_minutes=25,
            total_marks=20,
            start_time=datetime.now(timezone.utc) - timedelta(days=2),
            deadline=datetime.now(timezone.utc) + timedelta(days=3),
            is_published=True,
            show_answers=True
        )
        db.session.add(quiz1)
        db.session.flush()

        q1 = QuizQuestion(quiz_id=quiz1.id, question_text='Which normal form eliminates transitive dependency on the primary key?', question_type='mcq', marks=5, order_num=1)
        db.session.add(q1)
        db.session.flush()
        db.session.add_all([
            QuizOption(question_id=q1.id, option_text='First Normal Form (1NF)', is_correct=False, order_num=1),
            QuizOption(question_id=q1.id, option_text='Second Normal Form (2NF)', is_correct=False, order_num=2),
            QuizOption(question_id=q1.id, option_text='Third Normal Form (3NF)', is_correct=True, order_num=3),
            QuizOption(question_id=q1.id, option_text='Boyce-Codd Normal Form (BCNF)', is_correct=False, order_num=4)
        ])

        q2 = QuizQuestion(quiz_id=quiz1.id, question_text='Which index structure is best suited for range queries in relational databases?', question_type='mcq', marks=5, order_num=2)
        db.session.add(q2)
        db.session.flush()
        db.session.add_all([
            QuizOption(question_id=q2.id, option_text='Hash Index', is_correct=False, order_num=1),
            QuizOption(question_id=q2.id, option_text='B+ Tree Index', is_correct=True, order_num=2),
            QuizOption(question_id=q2.id, option_text='Bitmap Index', is_correct=False, order_num=3),
            QuizOption(question_id=q2.id, option_text='Linear Search List', is_correct=False, order_num=4)
        ])

        q3 = QuizQuestion(quiz_id=quiz1.id, question_text='Which ACID property guarantees that database changes persist even in the event of a crash?', question_type='mcq', marks=5, order_num=3)
        db.session.add(q3)
        db.session.flush()
        db.session.add_all([
            QuizOption(question_id=q3.id, option_text='Atomicity', is_correct=False, order_num=1),
            QuizOption(question_id=q3.id, option_text='Consistency', is_correct=False, order_num=2),
            QuizOption(question_id=q3.id, option_text='Isolation', is_correct=False, order_num=3),
            QuizOption(question_id=q3.id, option_text='Durability', is_correct=True, order_num=4)
        ])

        q4 = QuizQuestion(quiz_id=quiz1.id, question_text='In SQL, what is the default sorting order when using the ORDER BY clause?', question_type='mcq', marks=5, order_num=4)
        db.session.add(q4)
        db.session.flush()
        db.session.add_all([
            QuizOption(question_id=q4.id, option_text='ASC (Ascending)', is_correct=True, order_num=1),
            QuizOption(question_id=q4.id, option_text='DESC (Descending)', is_correct=False, order_num=2),
            QuizOption(question_id=q4.id, option_text='Random', is_correct=False, order_num=3),
            QuizOption(question_id=q4.id, option_text='By insertion timestamp', is_correct=False, order_num=4)
        ])

        # Pre-seed Aarav's completed attempt for quiz1
        attempt1 = QuizAttempt(
            quiz_id=quiz1.id,
            student_id=student_profiles[0].id,
            start_time=get_utc_now() - timedelta(hours=5),
            submit_time=get_utc_now() - timedelta(hours=4, minutes=35),
            score=20.0,
            total_marks=20,
            status='graded',
            feedback='Outstanding performance! All concepts demonstrated accurately.'
        )
        db.session.add(attempt1)
        db.session.flush()

        # Pre-seed Priya's attempt
        attempt2 = QuizAttempt(
            quiz_id=quiz1.id,
            student_id=student_profiles[1].id,
            start_time=get_utc_now() - timedelta(hours=6),
            submit_time=get_utc_now() - timedelta(hours=5, minutes=40),
            score=15.0,
            total_marks=20,
            status='graded',
            feedback='Good grasp of SQL principles. Review range query indexing.'
        )
        db.session.add(attempt2)

        # 10. Assignments & Practical Experiments
        assign_dbms = Assignment(
            title='Assignment 1: Database Schema Normalization & BCNF Decomposition',
            description='Design a 3NF and BCNF normalized schema for a multi-tenant hospital management system.',
            instructions='1. Draw the Entity-Relationship (ER) diagram.\n2. Write functional dependency sets.\n3. Show step-by-step 3NF and BCNF decomposition tables.\n4. Upload final writeup in PDF format (under 20 MB).',
            subject_id=sub_dbms.id,
            class_id=class_cse_a.id,
            teacher_id=t1_profile.id,
            type='assignment',
            max_marks=25,
            due_date=datetime.now(timezone.utc) + timedelta(days=5),
            is_published=True,
            allow_resubmission=True
        )
        db.session.add(assign_dbms)

        exp_dsa = Assignment(
            title='Practical Experiment 3: AVL Tree Rotation & Balanced Tree Verification',
            description='Implement an auto-balancing AVL tree in C++/Python with LL, RR, LR, and RL rotations.',
            instructions='1. Provide complete commented source code.\n2. Include test cases with tree balance factor verification.\n3. Include terminal output screenshots.\n4. Submit as PDF or DOCX (max 20 MB).',
            subject_id=sub_dsa.id,
            class_id=class_cse_a.id,
            teacher_id=t2_profile.id,
            type='experiment',
            max_marks=30,
            due_date=datetime.now(timezone.utc) + timedelta(days=7),
            is_published=True,
            allow_resubmission=True
        )
        db.session.add(exp_dsa)
        db.session.flush()

        # Seed sample submission from Aarav
        sub_sample = Submission(
            assignment_id=assign_dbms.id,
            student_id=student_profiles[0].id,
            status='graded',
            submitted_at=get_utc_now() - timedelta(days=1),
            marks_obtained=24.0,
            feedback='Excellent work on functional dependency proofs and ER diagrams!',
            graded_by=t1_profile.id,
            graded_at=get_utc_now()
        )
        db.session.add(sub_sample)

        # 11. Notifications
        for sp in student_profiles:
            db.session.add(Notification(
                user_id=sp.user_id,
                title='Welcome to EduPortal',
                message='Welcome to the College Attendance and Academic Management Portal. Check your profile, attendance, and upcoming quizzes.',
                type='info',
                link='/student/dashboard'
            ))

        # Rohit has low attendance alert
        db.session.add(Notification(
            user_id=student_profiles[2].user_id,
            title='Low Attendance Warning',
            message='Your attendance is currently below the mandatory 75% college requirement. Please meet your class advisor.',
            type='warning',
            link='/student/attendance'
        ))

        db.session.commit()
        print("[Database] Successfully seeded all accounts, departments, subjects, quizzes, and sample data!")


def ensure_multi_year_sections():
    """Idempotently ensure FY (1st Year) and SY (2nd Year) classes, subjects, allocations, and sample students exist alongside TY."""
    with app.app_context():
        db.create_all()
        dept_cse = Department.query.filter_by(code='CSE').first()
        if not dept_cse:
            return

        t1 = TeacherProfile.query.filter_by(employee_id='EMP-CSE-101').first()
        t2 = TeacherProfile.query.filter_by(employee_id='EMP-CSE-102').first()
        if not t1:
            t1 = TeacherProfile.query.first()
        if not t2:
            t2 = t1

        year_configs = [
            {
                'class_name': 'CSE 1st Year (FY) - Div A',
                'semester': 1,
                'division': 'A',
                'subjects': [
                    ('Programming in C', 'CS101', 1, 4, t1),
                    ('Engineering Mathematics I', 'CS102', 1, 4, t2),
                ],
                'students': [
                    ('student.fy1@college.edu', 'Riya Kulkarni', 'FY-2025-01', 'PRN2025001001', 2025),
                    ('student.fy2@college.edu', 'Siddharth Nair', 'FY-2025-02', 'PRN2025001002', 2025),
                ],
                'coursework': [
                    ('FY Assignment 1: C Loops & Functions', 'assignment', 'CS101', t1, 25),
                    ('FY Experiment 1: Array & Pointer Lab', 'experiment', 'CS101', t1, 25),
                ]
            },
            {
                'class_name': 'CSE 2nd Year (SY) - Div A',
                'semester': 3,
                'division': 'A',
                'subjects': [
                    ('Object Oriented Programming (Java)', 'CS301', 3, 4, t1),
                    ('Digital Logic & Computer Architecture', 'CS302', 3, 4, t2),
                ],
                'students': [
                    ('student.sy1@college.edu', 'Karan Deshpande', 'SY-2024-01', 'PRN2024002001', 2024),
                    ('student.sy2@college.edu', 'Sneha Joshi', 'SY-2024-02', 'PRN2024002002', 2024),
                ],
                'coursework': [
                    ('SY Assignment 1: OOP Inheritance & Polymorphism', 'assignment', 'CS301', t1, 25),
                    ('SY Experiment 1: Java Collections & File Handling', 'experiment', 'CS301', t1, 25),
                ]
            }
        ]

        for cfg in year_configs:
            cls = ClassModel.query.filter_by(
                department_id=dept_cse.id, semester=cfg['semester'], division=cfg['division']
            ).first()
            if not cls:
                cls = ClassModel(
                    department_id=dept_cse.id,
                    name=cfg['class_name'],
                    academic_year='2025-2026',
                    semester=cfg['semester'],
                    division=cfg['division']
                )
                db.session.add(cls)
                db.session.flush()

            subject_map = {}
            for sub_name, sub_code, sem, credits, teacher in cfg['subjects']:
                sub = Subject.query.filter_by(code=sub_code).first()
                if not sub:
                    sub = Subject(
                        department_id=dept_cse.id,
                        name=sub_name,
                        code=sub_code,
                        semester=sem,
                        credits=credits
                    )
                    db.session.add(sub)
                    db.session.flush()
                subject_map[sub_code] = sub

                if teacher:
                    alloc = TeacherSubjectAssignment.query.filter_by(
                        teacher_id=teacher.id, subject_id=sub.id, class_id=cls.id
                    ).first()
                    if not alloc:
                        db.session.add(TeacherSubjectAssignment(
                            teacher_id=teacher.id,
                            subject_id=sub.id,
                            class_id=cls.id,
                            academic_year='2025-2026'
                        ))

            for email, full_name, roll, prn, adm_year in cfg['students']:
                if not User.query.filter_by(email=email).first() and not StudentProfile.query.filter_by(roll_number=roll).first():
                    u = User(email=email, full_name=full_name, role='student', is_active=True)
                    u.set_password('Student@123')
                    db.session.add(u)
                    db.session.flush()
                    sp = StudentProfile(
                        user_id=u.id,
                        roll_number=roll,
                        prn=prn,
                        department_id=dept_cse.id,
                        class_id=cls.id,
                        academic_year='2025-2026',
                        semester=cls.semester,
                        division=cls.division,
                        admission_year=adm_year,
                        college_email=email
                    )
                    sp.calculate_completion()
                    db.session.add(sp)

            for title, wtype, sub_code, teacher, max_m in cfg['coursework']:
                sub = subject_map.get(sub_code)
                if sub and teacher:
                    exists = Assignment.query.filter_by(title=title, class_id=cls.id).first()
                    if not exists:
                        db.session.add(Assignment(
                            title=title,
                            description=f'{title} for {cls.name}',
                            instructions='Complete the tasks and upload your PDF/DOCX report.',
                            subject_id=sub.id,
                            class_id=cls.id,
                            teacher_id=teacher.id,
                            type=wtype,
                            max_marks=max_m,
                            due_date=datetime.now(timezone.utc) + timedelta(days=7),
                            is_published=True,
                            allow_resubmission=True
                        ))

        db.session.commit()
        print("[Database] Verified FY, SY, and TY class sections.")


if __name__ == '__main__':
    seed_database()
    ensure_multi_year_sections()
