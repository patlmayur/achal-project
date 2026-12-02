import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import Navbar from './components/common/Navbar';
import Sidebar from './components/common/Sidebar';
import ProtectedRoute from './components/common/ProtectedRoute';

// Auth Pages
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagement from './pages/admin/UserManagement';
import FeeManagement from './pages/admin/FeeManagement';
import AcademicManagement from './pages/admin/AcademicManagement';
import Reports from './pages/admin/Reports';
import AuditLogs from './pages/admin/AuditLogs';

// Teacher Pages
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import AttendanceMarking from './pages/teacher/AttendanceMarking';
import QuizManagement from './pages/teacher/QuizManagement';
import AssignmentManagement from './pages/teacher/AssignmentManagement';
import MarksManagement from './pages/teacher/MarksManagement';
import Grading from './pages/teacher/Grading';

// Student Pages
import StudentDashboard from './pages/student/StudentDashboard';
import StudentAttendance from './pages/student/StudentAttendance';
import StudentQuizzes from './pages/student/StudentQuizzes';
import QuizAttemptPage from './pages/student/QuizAttemptPage';
import StudentAssignments from './pages/student/StudentAssignments';
import ResultsAnalytics from './pages/student/ResultsAnalytics';
import StudentProfilePage from './pages/student/StudentProfilePage';
import StudentFees from './pages/student/StudentFees';

const AppLayout = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
      <Navbar />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

const RootRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  if (user.role === 'teacher') return <Navigate to="/teacher/dashboard" replace />;
  return <Navigate to="/student/dashboard" replace />;
};

function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/" element={<RootRedirect />} />

            {/* Admin Routes */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin/dashboard" element={<AppLayout><AdminDashboard /></AppLayout>} />
              <Route path="/admin/users" element={<AppLayout><UserManagement /></AppLayout>} />
              <Route path="/admin/fees" element={<AppLayout><FeeManagement /></AppLayout>} />
              <Route path="/admin/academic" element={<AppLayout><AcademicManagement /></AppLayout>} />
              <Route path="/admin/reports" element={<AppLayout><Reports /></AppLayout>} />
              <Route path="/admin/audit-logs" element={<AppLayout><AuditLogs /></AppLayout>} />
            </Route>

            {/* Teacher Routes */}
            <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
              <Route path="/teacher/dashboard" element={<AppLayout><TeacherDashboard /></AppLayout>} />
              <Route path="/teacher/attendance" element={<AppLayout><AttendanceMarking /></AppLayout>} />
              <Route path="/teacher/quizzes" element={<AppLayout><QuizManagement /></AppLayout>} />
              <Route path="/teacher/assignments" element={<AppLayout><AssignmentManagement /></AppLayout>} />
              <Route path="/teacher/experiments" element={<AppLayout><AssignmentManagement /></AppLayout>} />
              <Route path="/teacher/marks" element={<AppLayout><MarksManagement /></AppLayout>} />
              <Route path="/teacher/grading" element={<AppLayout><Grading /></AppLayout>} />
            </Route>

            {/* Student Routes */}
            <Route element={<ProtectedRoute allowedRoles={['student']} />}>
              <Route path="/student/dashboard" element={<AppLayout><StudentDashboard /></AppLayout>} />
              <Route path="/student/attendance" element={<AppLayout><StudentAttendance /></AppLayout>} />
              <Route path="/student/fees" element={<AppLayout><StudentFees /></AppLayout>} />
              <Route path="/student/quizzes" element={<AppLayout><StudentQuizzes /></AppLayout>} />
              <Route path="/student/quizzes/attempt/:quizId" element={<AppLayout><QuizAttemptPage /></AppLayout>} />
              <Route path="/student/assignments" element={<AppLayout><StudentAssignments initialType="assignment" /></AppLayout>} />
              <Route path="/student/experiments" element={<AppLayout><StudentAssignments initialType="experiment" /></AppLayout>} />
              <Route path="/student/results" element={<AppLayout><ResultsAnalytics /></AppLayout>} />
              <Route path="/student/profile" element={<AppLayout><StudentProfilePage /></AppLayout>} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;
