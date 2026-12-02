# EduPortal - College Attendance & Academic Management System

A full-stack, responsive, and secure **College Attendance & Academic Management System** built with **React.js, Vite, Tailwind CSS, Python Flask REST API, MySQL/SQLite, JWT Authentication, and Recharts**.

---

## 🌟 Key Features by Role

### 🛡️ 1. Administrator
- **Dashboard & Institutional KPIs**: College-wide attendance metrics, active students, faculty count, and department-wise distribution charts.
- **User & Account Management**: Add, edit, activate/deactivate, and delete student and teacher accounts with role-based credentials.
- **Academic Setup**: Manage Departments, Courses, Classes, Divisions, and Curriculum Subjects.
- **Teacher-Subject Allocations**: Assign faculty members to subjects and classes for specific academic years.
- **Security Audit Logs**: Immutable system activity trail logging user actions, affected entities, IP addresses, and timestamps.
- **Institutional Reports**: Exportable and printable class-wise attendance and academic health reports.

### 👨‍🏫 2. Teacher (Faculty)
- **Assigned Classes Overview**: Quick access to assigned subjects, enrolled student rosters, and today's schedule.
- **Attendance Register & Marking**:
  - Filter by Class, Subject, Date, Session Type (Theory/Practical/Tutorial), and Topic.
  - Mark individual student status: **Present**, **Absent**, or **On Leave**.
  - One-click **"All Present"** / **"All Absent"** bulk actions.
  - Automatic calculation of attendance rates.
  - Automatic low-attendance alert triggers for students below 75%.
  - Session History tab for audit inspection and record correction.
- **Online Quiz Creation & Analytics**:
  - Author timed objective MCQ quizzes with start time, duration, and deadlines.
  - Design dynamic questions with point values and designate the correct answer key.
  - Analytics dashboard with score distribution bar charts (0-25%, 26-50%, 51-75%, 76-100%), highest/lowest/average scores, and participation rates.
- **Coursework & Practical Experiments**:
  - Publish Theory Assignments and Lab Experiments with problem statements and instructions.
  - Attach reference files (PDF, DOC, DOCX up to 20 MB).
  - Centralized **Evaluation Queue** to review student file submissions, award marks, and provide constructive feedback.

### 🎓 3. Student
- **Personalized Dashboard**:
  - Welcome greeting, Roll Number, PRN, Department, and Semester.
  - Live **Profile Completion Percentage** progress bar.
  - Automatic **Low Attendance Warning Banner** if attendance falls below 75%.
  - Upcoming quizzes countdown and pending coursework tracker.
  - Recent quiz score progression chart.
- **Attendance Tracker**:
  - Cumulative attendance percentage: `(Lectures Attended / Total Applicable Lectures) * 100`.
  - Subject-wise attendance progress bars with compliance status.
  - Detailed attendance history log with session topics, dates, and teacher remarks.
- **Online Quizzes**:
  - View available and upcoming exams.
  - Live countdown timer with auto-submission upon expiration.
  - Interactive radio-button MCQ interface with question navigator.
  - Instant score celebration modal with grade percentage.
- **Assignments & Practical Labs**:
  - Separate views for Theory Assignments and Practical Experiments.
  - Download teacher-provided instruction documents.
  - Drag-and-drop file uploader supporting **PDF, DOC, and DOCX (up to 20 MB)**.
  - Real-time status indicators: `Pending`, `Submitted`, `Late`, `Graded`.
  - View awarded marks and teacher feedback comments.
  - Resubmission support before deadlines.
- **Academic Results & Graphs**:
  - Recharts Bar Chart of individual quiz scores (Obtained vs Maximum Marks).
  - Recharts Line Chart illustrating academic progression over time.
  - Subject mastery averages with distinction / first-class classification.
- **Comprehensive 16-Field Student Profile**:
  - Full legal name, Roll number, PRN, Admission Year.
  - Department, Enrolled Class, Academic Year, Semester, Division.
  - Date of Birth, Gender, Mobile Number, College Email.
  - Permanent Address, Current/Hostel Address.
  - Parent/Guardian Name and Emergency Contact Number.
  - Dynamic completion percentage indicator.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite, Tailwind CSS, Lucide React, Axios, React Router v7 |
| **Data Visualization** | Recharts (Bar Charts, Line Charts, Area Charts, Pie Charts) |
| **Backend** | Python 3, Flask, Flask-CORS, Flask-JWT-Extended, Flask-SQLAlchemy |
| **Database** | MySQL 8.0 (with automatic PyMySQL driver & local SQLite fallback) |
| **Security & Auth** | JSON Web Tokens (JWT), Werkzeug password hashing, RBAC decorators |
| **File Storage** | Multi-part document upload handling (PDF, DOC, DOCX up to 20 MB) |

---

## 🚀 Quick Start Instructions

### 1. Backend Setup

```bash
cd backend

# Create and activate virtual environment (Windows)
python -m venv venv
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run database migrations and seed initial data
python seed.py

# Start Flask API server
python app.py
```
> The API will be available at `http://localhost:5000` (Health check: `http://localhost:5000/api/health`).

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start Vite development server
npm run dev
```
> The web application will be live at `http://localhost:5173`.

---

## 🔑 Pre-Seeded Demo Accounts

You can log in directly using the **One-Click Demo Buttons** on the login page, or manually enter these credentials:

| Role | Email Address | Password | Name & Details |
|---|---|---|---|
| **Administrator** | `admin@college.edu` | `Admin@123` | Dr. Rajesh Kulkarni (Principal & Admin) |
| **Teacher (Faculty)** | `teacher.sharma@college.edu` | `Teacher@123` | Prof. Vikram Sharma (Associate Professor & HOD, CSE) |
| **Teacher (Faculty)** | `teacher.patel@college.edu` | `Teacher@123` | Prof. Neha Patel (Assistant Professor, CSE) |
| **Student** | `student.aarav@college.edu` | `Student@123` | Aarav Mehta (Roll No: `CSE-2023-01`) |
| **Student** | `student.priya@college.edu` | `Student@123` | Priya Deshmukh (Roll No: `CSE-2023-02`) |
| **Student (Low Att.)** | `student.rohit@college.edu` | `Student@123` | Rohit Verma (Roll No: `CSE-2023-03` - triggers `< 75%` alert) |

---

## 🗄️ Database Architecture (23 Normalized Tables)

The database schema is fully defined in both [backend/schema.sql](file:///c:/Users/MAYUR%20MANGESH%20PATIL/OneDrive/Desktop/achal%20project/backend/schema.sql) and SQLAlchemy ORM models [backend/models.py](file:///c:/Users/MAYUR%20MANGESH%20PATIL/OneDrive/Desktop/achal%20project/backend/models.py):

1. `users`
2. `student_profiles`
3. `teacher_profiles`
4. `departments`
5. `courses`
6. `classes`
7. `subjects`
8. `teacher_subject_assignments`
9. `enrollments`
10. `attendance_sessions`
11. `attendance_records`
12. `quizzes`
13. `quiz_questions`
14. `quiz_options`
15. `quiz_attempts`
16. `quiz_answers`
17. `assignments`
18. `assignment_attachments`
19. `submissions`
20. `submission_files`
21. `grades`
22. `notifications`
23. `audit_logs`

---

## 🔒 Security & Validation Details

- **Password Encryption**: All passwords stored using Werkzeug PBKDF2 SHA-256 secure hashing.
- **JWT Protection**: All protected endpoints enforce `@jwt_required()` and custom `@role_required()` decorators.
- **20 MB File Limit**: Enforced both on the client via validation and on the server via `MAX_CONTENT_LENGTH = 20 * 1024 * 1024`.
- **Allowed Document Formats**: Restricted strictly to `.pdf`, `.doc`, and `.docx` with secure filename sanitization.
- **Audit Trails**: Critical operations (e.g., attendance marking, score adjustments, user registration) are saved to `audit_logs` with the operator's IP address and timestamp.
