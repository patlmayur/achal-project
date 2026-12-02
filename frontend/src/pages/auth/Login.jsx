import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  GraduationCap,
  Lock,
  Mail,
  User,
  Phone,
  RefreshCw,
  Info,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  BookOpen,
  UserCheck,
  Building2,
  Award,
  ChevronRight,
  ExternalLink
} from 'lucide-react';

const Login = () => {
  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Applicant Registration form state
  const [campus, setCampus] = useState('Mayur Demo Clg Campus');
  const [institute, setInstitute] = useState('Mayur Demo College');
  const [course, setCourse] = useState('B.Tech - Computer Engineering');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [captchaCode, setCaptchaCode] = useState('7K9P3');
  const [regSuccess, setRegSuccess] = useState('');
  const [regError, setRegError] = useState('');
  const [showGuidelines, setShowGuidelines] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const generateCaptcha = () => {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCaptchaCode(code);
    setCaptchaInput('');
  };

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'teacher') navigate('/teacher/dashboard');
      else navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials. Please verify your Email/Username and Password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = async (demoEmail, demoPw) => {
    setEmail(demoEmail);
    setPassword(demoPw);
    setError('');
    setIsSubmitting(true);
    try {
      const user = await login(demoEmail, demoPw);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'teacher') navigate('/teacher/dashboard');
      else navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Quick login failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');

    if (!firstName || !lastName || !regEmail || !regMobile) {
      setRegError('Please complete all required personal details (First Name, Last Name, Email, and Mobile No).');
      return;
    }

    if (captchaInput.trim().toUpperCase() !== captchaCode) {
      setRegError('Captcha code does not match. Please re-enter the characters shown in the security image.');
      generateCaptcha();
      return;
    }

    setRegSuccess(
      `Registration initiated successfully for ${firstName} ${lastName}! For instant demonstration access, use our demo student account below or login directly.`
    );
    setEmail('student.aarav@college.edu');
    setPassword('Student@123');
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col justify-between font-sans">
      {/* Top Utility Bar */}
      <div className="bg-slate-100 border-b border-slate-200 px-4 py-1.5 text-[11px] text-slate-600">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Mayur Demo Clg ERP System • Admissions &amp; Portal Session 2026-2027</span>
          </div>
          <div className="flex items-center gap-4 text-slate-500">
            <span className="hidden sm:inline">Affiliated to University • NAAC Accredited &apos;A&apos; Grade</span>
          </div>
        </div>
      </div>

      {/* Main Header / Institutional Banner */}
      <header className="bg-white border-b border-slate-200 shadow-sm py-4 px-4">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-center md:text-left">
            {/* College Crest / Logo Emblem */}
            <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 bg-white border-2 border-[#1e3a8a] rounded-full p-1.5 flex items-center justify-center shadow-md shadow-blue-900/10 relative">
              <div className="w-full h-full rounded-full bg-gradient-to-br from-blue-900 to-indigo-950 flex flex-col items-center justify-center text-white relative overflow-hidden">
                <GraduationCap className="w-7 h-7 text-amber-400 mb-0.5" />
                <span className="text-[7px] font-black tracking-widest text-white uppercase">MAYUR</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
                <span className="text-[11px] font-semibold text-blue-900 tracking-wider uppercase bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                  DEMO INSTITUTE
                </span>
                <span className="text-[11px] font-semibold text-amber-800 tracking-wider uppercase bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                  NAAC &apos;A&apos; GRADE
                </span>
              </div>
              <h1 className="text-lg sm:text-2xl font-black text-[#1e3a8a] tracking-tight mt-1 leading-snug">
                Mayur Demo College
              </h1>
              <p className="text-xs text-slate-600 font-medium">
                (Academic Management &amp; Student ERP Portal)
              </p>
              <p className="text-[11px] text-slate-500">
                Main Academic Campus, Maharashtra
              </p>
            </div>
          </div>

          {/* ERP Badge */}
          <div className="hidden lg:flex flex-col items-end border-l border-slate-200 pl-6">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Academic & Attendance</span>
            <span className="text-xl font-black text-[#1e3a8a] flex items-center gap-1.5">
              ERP PORTAL
            </span>
            <span className="text-[11px] text-slate-500">Role-Based Access Management</span>
          </div>
        </div>
      </header>

      {/* Main Content Area: Split 2-Column (Applicant Registration left + ERP Sign-in right) */}
      <main className="max-w-6xl w-full mx-auto p-4 sm:p-6 my-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* ================= LEFT COLUMN: Applicant Registration (span 7 or 8) ================= */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg shadow-sm p-4 sm:p-6">
            {/* Alert banner with icon and instructions link */}
            <div className="bg-[#d9edf7] border border-[#bce8f1] text-[#31708f] rounded p-3 mb-4 text-xs sm:text-sm flex items-center justify-between font-medium">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 shrink-0 text-[#31708f]" />
                <span>
                  <strong>Applicant Registration</strong> &bull; New Admissions
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowGuidelines(!showGuidelines)}
                className="underline hover:text-[#245269] text-xs font-bold transition flex items-center gap-1"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Instructions
              </button>
            </div>

            {/* Expandable Guidelines */}
            {showGuidelines && (
              <div className="bg-slate-50 border border-slate-200 rounded p-4 mb-4 text-xs text-slate-600 space-y-2">
                <h4 className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-blue-600" /> Registration & Login Guidelines
                </h4>
                <ul className="list-disc list-inside space-y-1 pl-1">
                  <li>Please enter your official academic details accurately.</li>
                  <li>Your institutional email will be used for all academic notifications and grades.</li>
                  <li>Students already enrolled can directly login using their Mayur Demo Clg ERP credentials on the right.</li>
                  <li>For quick grading & inspection testing, use the pre-configured Demo Pills below the login form.</li>
                </ul>
              </div>
            )}

            {regSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                <div>
                  <p className="font-semibold">{regSuccess}</p>
                  <p className="mt-1 text-emerald-700">Credentials have been pre-filled in the Portal Login box on the right. Click <strong>Login</strong> to proceed.</p>
                </div>
              </div>
            )}

            {regError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{regError}</span>
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              {/* Fieldset 1: Admission Process */}
              <fieldset className="border border-slate-300 rounded p-3 sm:p-4">
                <legend className="px-2 text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#71badd]" />
                  Admission Process
                </legend>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Campus</label>
                    <select
                      value={campus}
                      onChange={(e) => setCampus(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                    >
                      <option>Mayur Demo Clg Campus</option>
                      <option>Main Academic Campus</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Institute</label>
                    <select
                      value={institute}
                      onChange={(e) => setInstitute(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none truncate"
                    >
                      <option>Mayur Demo College</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Course / Programme</label>
                    <select
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                    >
                      <option>B.Tech - Computer Engineering</option>
                      <option>B.Tech - Information Technology</option>
                      <option>B.Tech - AI & Data Science</option>
                      <option>B.Tech - Mechanical Engineering</option>
                      <option>B.Tech - Civil Engineering</option>
                      <option>B.Tech - Electronics & Telecom</option>
                    </select>
                  </div>
                </div>
              </fieldset>

              {/* Fieldset 2: Personal Details */}
              <fieldset className="border border-slate-300 rounded p-3 sm:p-4">
                <legend className="px-2 text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#71badd]" />
                  Personal Details
                </legend>

                {/* 3 Name Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Aarav"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Middle Name / Father</label>
                    <input
                      type="text"
                      placeholder="e.g. Rajesh"
                      value={middleName}
                      onChange={(e) => setMiddleName(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Last Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Patil"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                    />
                  </div>
                </div>

                {/* Email and Mobile Number */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mt-3">
                  <div className="sm:col-span-7">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email ID *</label>
                    <input
                      type="email"
                      required
                      placeholder="applicant.email@example.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mobile No *</label>
                    <div className="flex">
                      <span className="inline-flex items-center px-2.5 text-xs text-slate-700 bg-slate-100 border border-r-0 border-slate-300 rounded-l">
                        🇮🇳 +91
                      </span>
                      <input
                        type="tel"
                        maxLength="10"
                        required
                        placeholder="9876543210"
                        value={regMobile}
                        onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, ''))}
                        className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-r focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Captcha Verification */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mt-4 items-center bg-slate-50 p-3 rounded border border-slate-200">
                  <div className="sm:col-span-5 flex items-center gap-2">
                    {/* Simulated Captcha Canvas/Box */}
                    <div className="bg-gradient-to-r from-slate-200 via-blue-100 to-slate-200 border border-slate-400 px-4 py-2 rounded text-base font-black tracking-widest text-slate-800 select-none shadow-inner font-mono line-through decoration-slate-500">
                      {captchaCode}
                    </div>
                    <button
                      type="button"
                      onClick={generateCaptcha}
                      title="Reload Captcha"
                      className="p-2 text-slate-600 hover:text-blue-700 transition"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="sm:col-span-7">
                    <input
                      type="text"
                      required
                      placeholder="Enter the Captcha shown"
                      value={captchaInput}
                      onChange={(e) => setCaptchaInput(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none uppercase font-mono tracking-wider"
                    />
                  </div>
                </div>

                {/* Submit Register Button */}
                <div className="mt-4 text-center">
                  <button
                    type="submit"
                    className="w-full sm:w-1/2 py-2.5 px-4 bg-[#71badd] hover:bg-[#5aa6ca] text-slate-900 font-bold rounded text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-2 mx-auto"
                  >
                    <UserCheck className="w-4 h-4" />
                    Register as Applicant
                  </button>
                </div>
              </fieldset>
            </form>
          </div>

          {/* ================= RIGHT COLUMN: ERP Academic Portal Sign In (span 5 or 4) ================= */}
          <div className="lg:col-span-5 bg-white border border-[#8D8787] rounded-lg shadow-sm p-5 sm:p-6">

            {/* Info notification replicating ERP alert-info */}
            <div className="bg-[#d9edf7] border border-[#bce8f1] text-[#31708f] rounded p-3 mb-5 text-center text-xs leading-relaxed font-medium">
              <span className="font-bold">Notice:</span> Once successfully registered please login with registered Email ID and password to access the academic & attendance portal.
            </div>

            <div className="text-center mb-4">
              <h2 className="text-base font-black text-slate-800 uppercase tracking-tight">
                ERP Portal Sign In
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Role-Based Academic Management
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Username / Email ID
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. rahul.student@college.edu"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded text-xs focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded text-xs focus:border-[#71badd] focus:ring-1 focus:ring-[#71badd] outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Remember me on this computer</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-blue-700 hover:underline font-medium text-xs"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 bg-[#71badd] hover:bg-[#5aa6ca] text-slate-900 font-bold rounded text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Lock className="w-4 h-4" />
                {isSubmitting ? 'Authenticating...' : 'Login to ERP Portal'}
              </button>
            </form>

            {/* Fast Quick Demo Role Switcher Buttons */}
            <div className="mt-6 pt-4 border-t border-slate-200">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center mb-2.5">
                One-Click Quick Login (Evaluation Demo)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickFill('student.aarav@college.edu', 'Student@123')}
                  className="py-2 px-1 text-center rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold transition"
                >
                  <UserCheck className="w-3.5 h-3.5 mx-auto mb-1 text-emerald-700" />
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('teacher.sharma@college.edu', 'Teacher@123')}
                  className="py-2 px-1 text-center rounded border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-semibold transition"
                >
                  <BookOpen className="w-3.5 h-3.5 mx-auto mb-1 text-indigo-700" />
                  Teacher
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('admin@college.edu', 'Admin@123')}
                  className="py-2 px-1 text-center rounded border border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-800 text-[11px] font-semibold transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5 mx-auto mb-1 text-purple-700" />
                  Admin
                </button>
              </div>
            </div>

            <div className="mt-4 text-center text-xs text-slate-500">
              Technical Assistance: <span className="font-semibold text-slate-700">0250-2338234</span> |{' '}
              <span className="font-semibold text-slate-700">erp@mayurdemoclg.edu.in</span>
            </div>
          </div>

        </div>
      </main>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl border border-slate-300 max-w-md w-full p-6 animate-in fade-in zoom-in-95">
            <h3 className="text-base font-bold text-slate-800 mb-2">Password Recovery</h3>
            <p className="text-xs text-slate-600 mb-4">
              Enter your registered academic Email ID to receive your password reset link or credentials hint.
            </p>
            {forgotMsg && (
              <div className="mb-3 p-2.5 bg-blue-50 border border-blue-200 text-blue-800 rounded text-xs">
                {forgotMsg}
              </div>
            )}
            <input
              type="email"
              placeholder="e.g. yourname@college.edu"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              className="w-full text-xs p-2.5 border border-slate-300 rounded mb-4 focus:border-[#71badd] outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  setForgotMsg('');
                }}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 border border-slate-200 rounded"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!forgotEmail) {
                    setForgotMsg('Please provide a valid registered email.');
                    return;
                  }
                  setForgotMsg(`Password recovery token dispatched to ${forgotEmail}. For standard demo testing: password is 'Student@123' or 'Teacher@123'.`);
                }}
                className="px-3 py-1.5 text-xs font-bold bg-[#71badd] text-slate-900 rounded"
              >
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Institutional Footer */}
      <footer className="bg-slate-900 text-slate-400 text-xs py-5 px-4 border-t border-slate-800 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div>
            <p className="text-slate-200 font-semibold">
              Mayur Demo College (Mayur Demo Clg)
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Main Academic Campus • Affiliated University ERP Portal
            </p>
          </div>
          <div className="text-[11px] text-slate-400 flex flex-wrap justify-center gap-3">
            <span className="text-slate-300 font-medium">Mayur Demo Clg Portal</span>
            <span>•</span>
            <span className="text-slate-300 font-medium">Academic Management System &copy; 2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Login;
