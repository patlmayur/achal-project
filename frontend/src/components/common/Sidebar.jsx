import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  User,
  BookOpen,
  Calendar,
  Clock,
  BarChart2,
  FileText,
  Building,
  MessageSquare,
  Users,
  Mic,
  CalendarCheck,
  HelpCircle,
  FileSpreadsheet,
  FlaskConical,
  Award,
  CheckSquare,
  ShieldAlert,
  GraduationCap,
  CreditCard
} from 'lucide-react';

const getMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `http://127.0.0.1:5000${url.startsWith('/') ? '' : '/'}${url}`;
};

const Sidebar = () => {
  const { user } = useAuth();
  const location = useLocation();
  const role = user?.role;

  // Student Info from active logged in profile
  const sp = user?.student_profile || {};
  const studentName = user?.full_name?.toUpperCase() || 'STUDENT';
  const rollNo = sp.roll_number || 'N/A';
  const photoUrl = sp.photo_url;
  const sem = sp.semester ? `SEM ${sp.semester}` : 'SEM III';
  const dept = sp.department_name ? `${sp.department_name}` : 'COMP [ COMP ]';
  const division = sp.division ? `Div: ${sp.division}` : 'Div: A';

  // Specific student links exactly matching Screenshot 1
  const studentMenuItems = [
    { name: 'DASHBOARD', path: '/student/dashboard', icon: LayoutDashboard },
    { name: 'PROFILE', path: '/student/profile', icon: User },
    { name: 'SYLLABUS', path: '/student/dashboard#syllabus', icon: BookOpen },
    { name: 'CALENDAR', path: '/student/dashboard#calendar', icon: Calendar },
    { name: 'TIME TABLE', path: '/student/dashboard#timetable', icon: Clock },
    { name: 'LIBRARY (0 Issued)', path: '/student/dashboard#library', icon: BarChart2 },
    { name: 'FEES DETAILS', path: '/student/fees', icon: FileText, customSymbol: '₹' },
    { name: 'LEAVE DETAILS', path: '/student/dashboard#leave', icon: FileText },
    { name: 'HOSTEL', path: '/student/dashboard#hostel', icon: Building },
    { name: 'CONTACT MENTOR', path: '/student/profile#mentor', icon: Users },
    { name: 'BLOGS', path: '/student/dashboard#blogs', icon: MessageSquare },
  ];

  // Teacher navigation
  const teacherLinks = [
    { name: 'Overview', path: '/teacher/dashboard', icon: LayoutDashboard },
    { name: 'Mark Attendance', path: '/teacher/attendance', icon: CalendarCheck },
    { name: 'Online Quizzes', path: '/teacher/quizzes', icon: HelpCircle },
    { name: 'Assignments', path: '/teacher/assignments', icon: FileSpreadsheet },
    { name: 'Practical Labs', path: '/teacher/experiments', icon: FlaskConical },
    { name: 'Marks Management', path: '/teacher/marks', icon: Award },
    { name: 'Submissions & Grading', path: '/teacher/grading', icon: CheckSquare },
  ];

  // Admin navigation
  const adminLinks = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'User Management', path: '/admin/users', icon: Users },
    { name: 'Fee Structures', path: '/admin/fees', icon: CreditCard },
    { name: 'Academic Setup', path: '/admin/academic', icon: BookOpen },
    { name: 'College Reports', path: '/admin/reports', icon: BarChart2 },
    { name: 'Security Audit Logs', path: '/admin/audit-logs', icon: ShieldAlert },
  ];

  // Render Student Sidebar
  if (role === 'student') {
    return (
      <aside className="w-56 bg-white border-r border-slate-200 min-h-[calc(100vh-85px)] p-2.5 flex flex-col justify-between hidden md:flex shrink-0 font-sans">
        <div className="space-y-3">

          {/* Student Profile Card (Matching Screenshot 1 exactly) */}
          <div className="border border-slate-300 rounded p-2.5 bg-white shadow-xs">
            <div className="flex gap-2.5 items-start">
              {/* Photo Box */}
              <div className="w-12 h-14 bg-slate-100 border border-slate-300 rounded shrink-0 overflow-hidden flex items-center justify-center">
                {photoUrl ? (
                  <img src={getMediaUrl(photoUrl)} alt="Student" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-8 h-8 text-slate-400" />
                )}
              </div>

              {/* Student Details */}
              <div className="text-[11px] leading-tight text-slate-800">
                <p className="font-bold uppercase tracking-tight line-clamp-2">
                  {studentName}
                </p>
                <p className="text-[10px] text-slate-500 mt-1 font-mono">
                  Roll No. : {rollNo}
                </p>
                <p className="text-[10px] text-slate-600 mt-0.5">
                  {sem}
                </p>
                <p className="text-[10px] text-slate-600">
                  {dept}
                </p>
                <p className="text-[10px] text-slate-600">
                  {division}
                </p>
              </div>
            </div>
          </div>

          {/* Vertical Menu Items */}
          <nav className="space-y-0.5 text-xs">
            {studentMenuItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path || (item.path === '/student/dashboard' && location.pathname === '/student/dashboard' && !location.hash);

              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded text-[11px] font-bold tracking-tight transition ${isActive
                      ? 'bg-[#0b5394] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                >
                  {item.customSymbol ? (
                    <span className="w-4 text-center font-bold text-xs">{item.customSymbol}</span>
                  ) : (
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>

        </div>

        {/* Floating Voice Microphone Icon */}
        <div className="pt-4 flex items-center justify-start pl-1">
          <button
            type="button"
            className="w-9 h-9 rounded-full bg-[#1e88e5] hover:bg-[#1976d2] text-white flex items-center justify-center shadow-md transition"
            title="Voice Assistant / Dictation"
          >
            <Mic className="w-4 h-4" />
          </button>
        </div>
      </aside>
    );
  }

  // Teacher & Admin Sidebars
  const links = role === 'admin' ? adminLinks : teacherLinks;

  return (
    <aside className="w-60 bg-white border-r border-slate-200 min-h-[calc(100vh-85px)] p-3 flex flex-col justify-between hidden md:flex shrink-0">
      <div className="space-y-4">
        <div>
          <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            {role} Portal
          </p>
          <nav className="space-y-1">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded text-xs font-semibold transition ${isActive
                      ? 'bg-[#0b5394] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>
      <div className="text-[10px] text-slate-400 px-3 py-2 border-t border-slate-100">
        Mayur Demo Clg ERP System
      </div>
    </aside>
  );
};

export default Sidebar;
