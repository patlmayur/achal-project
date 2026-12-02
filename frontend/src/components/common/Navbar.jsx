import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import {
  Bell,
  LogOut,
  User,
  Settings,
  ChevronDown,
  Megaphone,
  Grid,
  ExternalLink,
  BookOpen,
  Calendar,
  Clock,
  Award,
  Layers,
  FileCheck,
  CheckCircle,
  AlertTriangle,
  FileText,
  CreditCard
} from 'lucide-react';

const getMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `http://127.0.0.1:5000${url.startsWith('/') ? '' : '/'}${url}`;
};

const Navbar = () => {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead } = useNotifications();
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [timeStr, setTimeStr] = useState('');

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Live Clock (e.g. OCT 26, 2026 11:40:07 AM)
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const options = {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      };
      setTimeStr(now.toLocaleString('en-US', options).toUpperCase());
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifs(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const studentName = user?.full_name?.toUpperCase() || 'STUDENT';
  const photoUrl = user?.student_profile?.photo_url;

  return (
    <header className="sticky top-0 z-40 shadow-xs">
      {/* 1. PRIMARY TOP HEADER (Deep Navy Blue #0b5394) */}
      <div className="bg-[#0b5394] text-white px-4 lg:px-6 py-2.5 flex items-center justify-between">
        
        {/* Left: Quick Tools */}
        <div className="flex items-center gap-3">
          {/* Quick Icons */}
          <div className="flex items-center gap-2">
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setShowNotifs(!showNotifs)}
                className="p-1.5 hover:bg-white/10 rounded-md transition relative text-white"
                title="Announcements & Alerts"
              >
                <Megaphone className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-rose-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Popup */}
              {showNotifs && (
                <div className="absolute left-0 mt-2 w-80 bg-white rounded-xl shadow-2xl border border-slate-200 text-slate-800 py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-800">Academic Announcements</span>
                    <span className="text-[10px] text-blue-700 font-semibold">{unreadCount} New</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-50 text-xs">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-slate-400">No new announcements</div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => markAsRead(n.id)}
                          className="p-3 hover:bg-slate-50 cursor-pointer"
                        >
                          <p className="font-semibold text-slate-800 text-[11px]">{n.title}</p>
                          <p className="text-slate-500 text-[10px] mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              className="p-1.5 hover:bg-white/10 rounded-md transition text-white"
              title="Campus App Launcher"
            >
              <Grid className="w-4 h-4" />
            </button>

            <Link
              to="/"
              className="p-1.5 hover:bg-white/10 rounded-md transition text-white"
              title="Mayur Demo Clg Portal"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Right: User Identity & Profile Control */}
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold tracking-tight text-white leading-tight">
              {studentName}
            </p>
            <p className="text-[11px] text-blue-200 capitalize font-medium">
              {user?.role || 'Student'}
            </p>
          </div>

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 p-1 hover:bg-white/10 rounded-lg transition"
            >
              <div className="w-8 h-8 rounded-full bg-white text-[#0b5394] font-bold text-xs flex items-center justify-center overflow-hidden border border-white/40 shadow-xs">
                {photoUrl ? (
                  <img src={getMediaUrl(photoUrl)} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  studentName.charAt(0)
                )}
              </div>
              <Settings className="w-4 h-4 text-white/90 hover:text-white transition" />
            </button>

            {/* Profile Dropdown */}
            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 z-50 text-slate-800">
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-800 truncate">{studentName}</p>
                  <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
                </div>

                <Link
                  to="/student/profile"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-blue-50 transition"
                >
                  <User className="w-3.5 h-3.5 text-blue-700" />
                  <span>Student Profile</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 transition border-t border-slate-100"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. SECONDARY SUB-NAVBAR (White menu bar with Mayur Demo Clg Academic Functions) */}
      <div className="bg-white border-b border-slate-200 px-4 lg:px-6 py-1.5 text-xs text-slate-700 font-medium flex flex-wrap items-center justify-between gap-3 relative" ref={dropdownRef}>
        
        {/* Menu Items with Carats */}
        {user?.role === 'admin' ? (
          <div className="flex items-center gap-1 sm:gap-3 flex-wrap">
            <Link to="/admin/dashboard" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Admin Overview
            </Link>
            <Link to="/admin/users" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              User Accounts
            </Link>
            <Link to="/admin/fees" className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 font-bold flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5" />
              <span>Fee Structures</span>
            </Link>
            <Link to="/admin/academic" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Academic Setup
            </Link>
            <Link to="/admin/reports" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              College Reports
            </Link>
            <Link to="/admin/audit-logs" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Security Audit
            </Link>
          </div>
        ) : user?.role === 'teacher' ? (
          <div className="flex items-center gap-1 sm:gap-3 flex-wrap">
            <Link to="/teacher/dashboard" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Overview
            </Link>
            <Link to="/teacher/attendance" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Attendance
            </Link>
            <Link to="/teacher/quizzes" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Quizzes
            </Link>
            <Link to="/teacher/assignments" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Assignments & Lab Docs
            </Link>
            <Link to="/teacher/marks" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Marks
            </Link>
            <Link to="/teacher/grading" className="px-2.5 py-1 rounded hover:bg-slate-100 font-semibold text-slate-700">
              Pending Queue
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-1 sm:gap-4 flex-wrap">
            {/* Item 1: Institute */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'institute' ? null : 'institute')}
                className="flex items-center gap-1 py-1 px-2 rounded hover:bg-slate-100 text-slate-700 transition"
              >
                <span>Institute</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>
              {activeDropdown === 'institute' && (
                <div className="absolute left-0 mt-1 w-48 bg-[#0b5394] text-white rounded shadow-lg border border-blue-900 py-1 z-50 text-xs">
                  <Link to="/student/dashboard" onClick={() => setActiveDropdown(null)} className="block px-3 py-1.5 hover:bg-blue-800 border-b border-blue-800/40">About Mayur Demo Clg</Link>
                  <Link to="/student/dashboard" onClick={() => setActiveDropdown(null)} className="block px-3 py-1.5 hover:bg-blue-800">Departments & Faculty</Link>
                </div>
              )}
            </div>

            {/* Item 2: Personal */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'personal' ? null : 'personal')}
                className="flex items-center gap-1 py-1 px-2 rounded hover:bg-slate-100 text-slate-700 transition"
              >
                <span>Personal</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>
              {activeDropdown === 'personal' && (
                <div className="absolute left-0 mt-1 w-48 bg-[#0b5394] text-white rounded shadow-lg border border-blue-900 py-1 z-50 text-xs">
                  <Link to="/student/profile" onClick={() => setActiveDropdown(null)} className="block px-3 py-1.5 hover:bg-blue-800 border-b border-blue-800/40">Student Dossier</Link>
                  <Link to="/student/profile" onClick={() => setActiveDropdown(null)} className="block px-3 py-1.5 hover:bg-blue-800">Photo & Signature</Link>
                </div>
              )}
            </div>

            {/* Item 3: Academic Schedules */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'schedules' ? null : 'schedules')}
                className="flex items-center gap-1 py-1 px-2 rounded hover:bg-slate-100 text-slate-700 transition"
              >
                <span>Academic Schedules</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>
              {activeDropdown === 'schedules' && (
                <div className="absolute left-0 mt-1 w-52 bg-[#0b5394] text-white rounded shadow-lg border border-blue-900 py-1 z-50 text-xs">
                  <Link to="/student/dashboard" onClick={() => setActiveDropdown(null)} className="block px-3 py-1.5 hover:bg-blue-800 border-b border-blue-800/40">Class Time Table</Link>
                  <Link to="/student/attendance" onClick={() => setActiveDropdown(null)} className="block px-3 py-1.5 hover:bg-blue-800">Lecture Attendance</Link>
                </div>
              )}
            </div>

            {/* Item 4: Academic Functions */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'functions' ? null : 'functions')}
                className={`flex items-center gap-1 py-1 px-2 rounded transition font-semibold ${
                  activeDropdown === 'functions' ? 'bg-[#0b5394] text-white' : 'hover:bg-slate-100 text-slate-800'
                }`}
              >
                <span>Academic Functions</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {activeDropdown === 'functions' && (
                <div className="absolute left-0 mt-1 w-56 bg-[#0b5394] text-white rounded-sm shadow-xl border border-blue-900 py-0 z-50 text-xs divide-y divide-blue-800/60 font-medium animate-in fade-in zoom-in-95">
                  <Link
                    to="/student/dashboard"
                    onClick={() => setActiveDropdown(null)}
                    className="block px-3.5 py-2 hover:bg-[#084074] transition"
                  >
                    Courses
                  </Link>
                  <Link
                    to="/student/experiments"
                    onClick={() => setActiveDropdown(null)}
                    className="block px-3.5 py-2 hover:bg-[#084074] transition"
                  >
                    Projects & Practical Labs
                  </Link>
                  <Link
                    to="/student/fees"
                    onClick={() => setActiveDropdown(null)}
                    className="block px-3.5 py-2 hover:bg-[#084074] transition font-bold text-amber-200"
                  >
                    Fees & Institutional Charges
                  </Link>
                  <Link
                    to="/student/profile"
                    onClick={() => setActiveDropdown(null)}
                    className="block px-3.5 py-2 hover:bg-[#084074] transition"
                  >
                    Course Registration
                  </Link>
                  <Link
                    to="/student/results"
                    onClick={() => setActiveDropdown(null)}
                    className="block px-3.5 py-2 hover:bg-[#084074] transition flex items-center justify-between"
                  >
                    <span>University Exam/Result</span>
                    <span className="text-[10px]">&gt;</span>
                  </Link>
                  <Link
                    to="/student/assignments"
                    onClick={() => setActiveDropdown(null)}
                    className="block px-3.5 py-2 hover:bg-[#084074] transition"
                  >
                    Online Assessment
                  </Link>
                  <Link
                    to="/student/results"
                    onClick={() => setActiveDropdown(null)}
                    className="block px-3.5 py-2 hover:bg-[#084074] transition"
                  >
                    Online Assessment Result
                  </Link>
                  <Link
                    to="/student/profile"
                    onClick={() => setActiveDropdown(null)}
                    className="block px-3.5 py-2 hover:bg-[#084074] transition"
                  >
                    Mentor Feedback
                  </Link>
                </div>
              )}
            </div>

            {/* Item 5: Communication */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'communication' ? null : 'communication')}
                className="flex items-center gap-1 py-1 px-2 rounded hover:bg-slate-100 text-slate-700 transition"
              >
                <span>Communication</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>
              {activeDropdown === 'communication' && (
                <div className="absolute left-0 mt-1 w-48 bg-[#0b5394] text-white rounded shadow-lg border border-blue-900 py-1 z-50 text-xs">
                  <Link to="/student/dashboard" onClick={() => setActiveDropdown(null)} className="block px-3 py-1.5 hover:bg-blue-800 border-b border-blue-800/40">Bulletin Board</Link>
                  <Link to="/student/dashboard" onClick={() => setActiveDropdown(null)} className="block px-3 py-1.5 hover:bg-blue-800">Faculty Notices</Link>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right side live timestamp from Screenshot 3 */}
        <div className="text-[11px] font-mono text-slate-500 font-semibold tracking-wider hidden md:block">
          {timeStr}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
