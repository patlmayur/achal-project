import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import {
  auth,
  googleProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  updateProfile
} from '../../firebase';
import {
  GraduationCap,
  Lock,
  Mail,
  User,
  RefreshCw,
  Info,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
  BookOpen,
  UserCheck,
  Building2,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  FileText,
  Clock,
  Award,
  BarChart3,
  CreditCard,
  Layers,
  PhoneCall
} from 'lucide-react';

const ROLE_SHOWCASE = {
  student: {
    label: 'Student Portal',
    badge: 'FY • SY • TY Academic Hub',
    headline: 'Submit coursework, attempt quizzes, and track live grades.',
    accent: 'from-blue-500 to-indigo-500',
    features: [
      'Upload Assignments & Lab Experiments (PDF, DOC, DOCX up to 20 MB)',
      'Attempt timed online quizzes with instant scoring & analytics',
      'Track subject-wise attendance percentage across semesters',
      'View verified fee receipts, marks, and faculty remarks'
    ],
    stats: [
      { label: 'Coursework', value: 'PDF / Word' },
      { label: 'Evaluation', value: 'Live Marks' },
      { label: 'Security', value: 'Firebase Verified' }
    ]
  },
  teacher: {
    label: 'Faculty Workbench',
    badge: 'Class & Subject Evaluation',
    headline: 'Evaluate student submissions inline with photos & roll lists.',
    accent: 'from-emerald-500 to-teal-500',
    features: [
      'View separated FY, SY & TY class submission boards in one place',
      'Read submitted .docx & .pdf files inline or download originals',
      'Grade whole batches with visibility toggles & remarks',
      'Mark daily lecture attendance and publish timed MCQ quizzes'
    ],
    stats: [
      { label: 'Doc Viewer', value: 'Inline .docx/.pdf' },
      { label: 'Batch Grading', value: '1-Click Save' },
      { label: 'Year Scope', value: 'FY • SY • TY' }
    ]
  },
  admin: {
    label: 'Admin Control',
    badge: 'Campus Governance Suite',
    headline: 'Manage departments, faculty allocations, fees & audit logs.',
    accent: 'from-amber-500 to-orange-500',
    features: [
      'Configure departments, degree programs, classes & subject mappings',
      'Allocate faculty members to FY, SY & TY divisions',
      'Track tuition fee receipts, pending balances & reports',
      'Inspect complete system-wide security & activity audit logs'
    ],
    stats: [
      { label: 'Allocations', value: 'Dept & Class' },
      { label: 'Governance', value: 'Audit Trail' },
      { label: 'Finance', value: 'Fee Ledger' }
    ]
  }
};

const CAMPUS_MODULES = [
  {
    id: 'coursework',
    icon: FileText,
    title: 'Assignments & Lab Experiments',
    tag: 'Inline Word & PDF Viewer',
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    summary: 'Dedicated submission workspaces for assignments and practical experiments with inline .docx and .pdf viewing, student photo rosters, and batch grading.'
  },
  {
    id: 'attendance',
    icon: Layers,
    title: 'Year-Wise Academic Tracking',
    tag: 'FY • SY • TY Isolation',
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    summary: 'Automatic class and academic-year separation so First, Second, and Third Year cohorts access only their respective subjects, attendance, and coursework.'
  },
  {
    id: 'quizzes',
    icon: Clock,
    title: 'Timed Quizzes & Analytics',
    tag: 'Instant Evaluation',
    color: 'text-amber-600 bg-amber-50 border-amber-200',
    summary: 'Countdown-enforced MCQ assessments with auto-submission, instant score breakdown, and class performance analytics for faculty.'
  },
  {
    id: 'fees',
    icon: CreditCard,
    title: 'Fees, Results & Security',
    tag: 'Firebase Protected',
    color: 'text-sky-600 bg-sky-50 border-sky-200',
    summary: 'End-to-end Firebase email verification & Google sign-in, fee ledger transparency, and complete institutional audit logs.'
  }
];

const Login = () => {
  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loginSuccessMsg, setLoginSuccessMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Interactive home page UI state
  const [activeShowcaseRole, setActiveShowcaseRole] = useState('student');
  const [activeModuleId, setActiveModuleId] = useState('coursework');
  const [showRegPw, setShowRegPw] = useState(false);
  const authSectionRef = useRef(null);
  const loginSectionRef = useRef(null);
  const registerSectionRef = useRef(null);

  const scrollToRef = (ref) => {
    ref?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Unverified Login states + Email OTP Login fallback mode
  const [loginMode, setLoginMode] = useState('password'); // 'password' | 'otp'
  const [loginFirebaseUnverified, setLoginFirebaseUnverified] = useState(false);
  const [loginOtpNeeded, setLoginOtpNeeded] = useState(false);
  const [loginOtpCode, setLoginOtpCode] = useState('');
  const [loginDevOtp, setLoginDevOtp] = useState('');
  const [otpLoginSent, setOtpLoginSent] = useState(false);
  const [showDemoInfo, setShowDemoInfo] = useState(false);

  // Metadata from backend for real Student/Teacher registration
  const [departments, setDepartments] = useState([]);
  const [classes, setClasses] = useState([]);

  // Registration form state
  const [regRole, setRegRole] = useState('student');
  const [departmentId, setDepartmentId] = useState('');
  const [classId, setClassId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [captchaCode, setCaptchaCode] = useState('7K9P3');

  // Registration Firebase email verification step
  const [regStep, setRegStep] = useState('form'); // 'form' | 'verify_link'
  const [otpEmail, setOtpEmail] = useState('');
  const [regInfoMsg, setRegInfoMsg] = useState('');
  const [regSuccess, setRegSuccess] = useState('');
  const [regError, setRegError] = useState('');
  const [isRegSubmitting, setIsRegSubmitting] = useState(false);
  const [showGuidelines, setShowGuidelines] = useState(false);

  // Forgot Password modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState('email'); // 'email' | 'reset'
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPw, setForgotNewPw] = useState('');
  const [forgotDevOtp, setForgotDevOtp] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotErr, setForgotErr] = useState('');
  const [isForgotLoading, setIsForgotLoading] = useState(false);

  const { login, loginWithOtp, firebaseAuth, verifyOtp } = useAuth();
  const navigate = useNavigate();

  const navigateByRole = (role) => {
    if (role === 'admin') navigate('/admin/dashboard');
    else if (role === 'teacher') navigate('/teacher/dashboard');
    else navigate('/student/dashboard');
  };

  const formatFirebaseError = (err) => {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') return 'This email is already registered with Firebase. Please sign in on the right or reset your password.';
    if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
    if (code === 'auth/weak-password') return 'Password must be at least 6 characters long.';
    if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait a minute and try again.';
    if (code === 'auth/popup-closed-by-user') return 'Google sign-in popup was closed before completing.';
    if (code === 'auth/operation-not-allowed') return 'Enable Email/Password & Google Sign-In in Firebase Console -> Authentication -> Sign-in method.';
    if (code === 'auth/unauthorized-domain') return 'Add this domain under Firebase Console -> Authentication -> Settings -> Authorized domains.';
    if (code.includes('api-key-not-valid')) return 'Firebase API key is missing or invalid. Set VITE_FIREBASE_API_KEY in Vercel Environment Variables (and Redeploy) or in frontend/.env.local.';
    return err?.response?.data?.error || err?.message || 'Authentication failed.';
  };

  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const [deptRes, classRes] = await Promise.all([
          api.get('/admin/departments'),
          api.get('/admin/classes')
        ]);
        const depts = deptRes.data || [];
        const cls = classRes.data || [];
        setDepartments(depts);
        setClasses(cls);
        if (cls.length > 0) {
          setClassId(String(cls[0].id));
          setDepartmentId(String(cls[0].department_id || depts[0]?.id || ''));
        } else if (depts.length > 0) {
          setDepartmentId(String(depts[0].id));
        }
      } catch (err) {
        console.error('Failed to load departments/classes', err);
      }
    };
    fetchMeta();
  }, []);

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
    setLoginSuccessMsg('');
    setLoginFirebaseUnverified(false);
    setLoginOtpNeeded(false);
    setIsSubmitting(true);

    const cleanEmail = email.trim().toLowerCase();
    try {
      // Primary: Firebase Email/Password authentication
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      await cred.user.reload();

      if (!cred.user.emailVerified) {
        setLoginFirebaseUnverified(true);
        setError(`Email "${cleanEmail}" is not verified yet. Open the Firebase verification link in your inbox, then click "Check & Sign In" below.`);
        return;
      }

      const idToken = await cred.user.getIdToken(true);
      const data = await firebaseAuth({ id_token: idToken, mode: 'login' });
      if (data?.user) {
        navigateByRole(data.user.role);
      }
    } catch (fbErr) {
      const code = fbErr?.code || '';
      // Fallback to local portal auth for pre-seeded / existing SQLite accounts not in Firebase
      if (
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/operation-not-allowed' ||
        code.includes('api-key-not-valid')
      ) {
        try {
          const user = await login(cleanEmail, password);
          navigateByRole(user.role);
          return;
        } catch (localErr) {
          const data = localErr.response?.data || {};
          if (localErr.response?.status === 403 && data.requires_otp) {
            setLoginOtpNeeded(true);
            setLoginDevOtp(data.dev_otp || '');
            setError(data.error || 'Please verify your email OTP to log in.');
          } else {
            setError(data.error || 'Invalid credentials. Please verify your Email ID and Password.');
          }
          return;
        }
      }
      setError(formatFirebaseError(fbErr));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckLoginVerification = async () => {
    setError('');
    setLoginSuccessMsg('');
    setIsSubmitting(true);
    try {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        setLoginFirebaseUnverified(false);
        setError('Please sign in with your email and password again.');
        return;
      }
      await fbUser.reload();
      if (!fbUser.emailVerified) {
        setError('Still waiting for email verification. Please click the link in your Firebase email (check Spam/Promotions too), then click Check again.');
        return;
      }
      const idToken = await fbUser.getIdToken(true);
      const data = await firebaseAuth({ id_token: idToken, mode: 'login' });
      setLoginFirebaseUnverified(false);
      if (data?.user) navigateByRole(data.user.role);
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendLoginVerification = async () => {
    setError('');
    setLoginSuccessMsg('');
    try {
      if (!auth.currentUser) {
        setError('Please enter your password and click Login first.');
        return;
      }
      await sendEmailVerification(auth.currentUser);
      setLoginSuccessMsg(`Verification link re-sent to ${auth.currentUser.email}. Check your inbox & spam folder.`);
    } catch (err) {
      setError(formatFirebaseError(err));
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setRegError('');
    setLoginSuccessMsg('');
    setLoginFirebaseUnverified(false);
    setIsSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken(true);
      const matchedClass = classes.find((c) => String(c.id) === String(classId));
      const data = await firebaseAuth({
        id_token: idToken,
        mode: 'google',
        role: regRole,
        full_name: cred.user.displayName || undefined,
        department_id: departmentId ? Number(departmentId) : matchedClass?.department_id,
        class_id: regRole === 'student' && classId ? Number(classId) : undefined,
        roll_number: regRole === 'student' && rollNumber.trim() ? rollNumber.trim() : undefined,
        employee_id: regRole === 'teacher' && employeeId.trim() ? employeeId.trim() : undefined
      });
      if (data?.user) navigateByRole(data.user.role);
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyLoginOtp = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      await verifyOtp(email.trim(), loginOtpCode, 'register');
      setLoginOtpNeeded(false);
      setLoginOtpCode('');
      setLoginDevOtp('');
      const user = await login(email.trim(), password);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'teacher') navigate('/teacher/dashboard');
      else navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid OTP code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendLoginOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoginSuccessMsg('');
    if (!email.trim()) {
      setError('Please enter your registered email address.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await api.post('/auth/login-otp/send', { email: email.trim().toLowerCase() });
      setOtpLoginSent(true);
      setLoginOtpCode('');
      setLoginDevOtp(res.data.dev_otp || '');
      setLoginSuccessMsg(res.data.message || 'Login OTP sent to your email.');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not send login OTP.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyEmailOtpLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const user = await loginWithOtp(email.trim().toLowerCase(), loginOtpCode);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'teacher') navigate('/teacher/dashboard');
      else navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid or expired OTP.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');

    if (!firstName.trim() || !lastName.trim() || !regEmail.trim() || !regPassword) {
      setRegError('Please fill First Name, Last Name, Email ID, and Password.');
      return;
    }

    if (regPassword.length < 6) {
      setRegError('Password must be at least 6 characters long.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setRegError('Password and Confirm Password do not match.');
      return;
    }

    if (captchaInput.trim().toUpperCase() !== captchaCode) {
      setRegError('Captcha code does not match. Please re-enter the characters shown.');
      generateCaptcha();
      return;
    }

    const fullName = [firstName.trim(), middleName.trim(), lastName.trim()].filter(Boolean).join(' ');
    const normalizedEmail = regEmail.trim().toLowerCase();
    const matchedClass = classes.find((c) => String(c.id) === String(classId));

    setIsRegSubmitting(true);
    let fbUser = null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, regPassword);
      fbUser = cred.user;
      await updateProfile(fbUser, { displayName: fullName });
      await sendEmailVerification(fbUser, {
        url: `${window.location.origin}/login`,
        handleCodeInApp: false
      });

      const idToken = await fbUser.getIdToken(true);
      const payload = {
        id_token: idToken,
        mode: 'register',
        full_name: fullName,
        role: regRole,
        department_id: departmentId ? Number(departmentId) : matchedClass?.department_id,
        class_id: regRole === 'student' && classId ? Number(classId) : undefined,
        roll_number: regRole === 'student' ? rollNumber.trim() : undefined,
        employee_id: regRole === 'teacher' ? employeeId.trim() : undefined,
        mobile_number: regMobile.trim()
      };

      try {
        const res = await firebaseAuth(payload);
        if (res?.user) {
          navigateByRole(res.user.role);
          return;
        }
      } catch (backendErr) {
        if (backendErr.response?.status === 403 && backendErr.response?.data?.requires_verification) {
          setOtpEmail(normalizedEmail);
          setEmail(normalizedEmail);
          setRegInfoMsg(
            backendErr.response.data.error ||
            `Firebase verification link sent to ${normalizedEmail}. Open your inbox and click the link to activate your account.`
          );
          setRegStep('verify_link');
          return;
        }
        // Roll back newly created Firebase user on validation error (e.g., duplicate roll number)
        if (fbUser) {
          await fbUser.delete().catch(() => { });
        }
        throw backendErr;
      }
    } catch (err) {
      setRegError(formatFirebaseError(err));
      generateCaptcha();
    } finally {
      setIsRegSubmitting(false);
    }
  };

  const handleCheckRegFirebaseVerification = async () => {
    setRegError('');
    setIsRegSubmitting(true);
    try {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        setRegError('Session expired. Please sign in on the right once you click the verification link in your email.');
        return;
      }
      await fbUser.reload();
      if (!fbUser.emailVerified) {
        setRegError('Email is not verified yet. Please click the verification link sent by Firebase in your inbox (or Spam folder), then click Check & Sign In.');
        return;
      }

      const idToken = await fbUser.getIdToken(true);
      const fullName = [firstName.trim(), middleName.trim(), lastName.trim()].filter(Boolean).join(' ');
      const matchedClass = classes.find((c) => String(c.id) === String(classId));
      const res = await firebaseAuth({
        id_token: idToken,
        mode: 'register',
        full_name: fullName || fbUser.displayName || undefined,
        role: regRole,
        department_id: departmentId ? Number(departmentId) : matchedClass?.department_id,
        class_id: regRole === 'student' && classId ? Number(classId) : undefined,
        roll_number: regRole === 'student' ? rollNumber.trim() : undefined,
        employee_id: regRole === 'teacher' ? employeeId.trim() : undefined,
        mobile_number: regMobile.trim()
      });

      if (res?.user) {
        navigateByRole(res.user.role);
      } else {
        setRegSuccess('Email verified! You can now sign in on the right.');
        setRegStep('form');
      }
    } catch (err) {
      setRegError(formatFirebaseError(err));
    } finally {
      setIsRegSubmitting(false);
    }
  };

  const handleResendFirebaseRegEmail = async () => {
    setRegError('');
    try {
      if (!auth.currentUser) {
        setRegError('Please sign in on the right with your email & password to resend the verification link.');
        return;
      }
      await sendEmailVerification(auth.currentUser, {
        url: `${window.location.origin}/login`,
        handleCodeInApp: false
      });
      setRegInfoMsg(
        `A fresh Firebase verification link has been sent to ${otpEmail}. Please check Inbox, Spam, or Promotions for "noreply@mayur-demo-clg.firebaseapp.com".`
      );
    } catch (err) {
      setRegError(formatFirebaseError(err));
    }
  };

  const handleSendForgotOtp = async () => {
    setForgotErr('');
    setForgotMsg('');
    if (!forgotEmail.trim()) {
      setForgotErr('Please enter your registered email address.');
      return;
    }
    setIsForgotLoading(true);
    const cleanForgotEmail = forgotEmail.trim().toLowerCase();
    try {
      await sendPasswordResetEmail(auth, cleanForgotEmail);
      setForgotMsg(`Firebase password reset link sent to ${cleanForgotEmail}. Open your inbox (and spam folder) to set a new password.`);
    } catch (fbErr) {
      try {
        const res = await api.post('/auth/forgot-password/send-otp', { email: cleanForgotEmail });
        setForgotDevOtp(res.data.dev_otp || '');
        setForgotMsg(res.data.message || 'OTP sent to your email.');
        setForgotStep('reset');
      } catch (err) {
        setForgotErr(err.response?.data?.error || formatFirebaseError(fbErr));
      }
    } finally {
      setIsForgotLoading(false);
    }
  };

  const handleResetPasswordWithOtp = async () => {
    setForgotErr('');
    setForgotMsg('');
    if (!forgotOtp.trim() || forgotNewPw.length < 6) {
      setForgotErr('Enter the 6-digit OTP and a new password (min 6 characters).');
      return;
    }
    setIsForgotLoading(true);
    try {
      const res = await api.post('/auth/forgot-password/reset', {
        email: forgotEmail.trim(),
        otp: forgotOtp.trim(),
        new_password: forgotNewPw
      });
      setLoginSuccessMsg(res.data.message || 'Password reset! Sign in with your new password.');
      setEmail(forgotEmail.trim());
      setShowForgotModal(false);
      setForgotStep('email');
      setForgotOtp('');
      setForgotNewPw('');
      setForgotDevOtp('');
    } catch (err) {
      setForgotErr(err.response?.data?.error || 'Failed to reset password.');
    } finally {
      setIsForgotLoading(false);
    }
  };

  const currentShowcase = ROLE_SHOWCASE[activeShowcaseRole] || ROLE_SHOWCASE.student;
  const activeModule = CAMPUS_MODULES.find((m) => m.id === activeModuleId) || CAMPUS_MODULES[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col justify-between font-sans selection:bg-indigo-600 selection:text-white">
      {/* Top Institutional Status Bar */}
      <div className="bg-slate-950 text-slate-300 px-4 py-1.5 text-[11px] border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold border border-emerald-500/25">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Portal Live
            </span>
            <span className="text-slate-300">Mayur Demo College ERP &bull; Academic Session 2026&ndash;2027</span>
          </div>
          <div className="flex items-center gap-4 text-slate-400">
            <span className="hidden sm:inline">Affiliated University Campus &bull; NAAC &apos;A&apos; Grade</span>
            <span className="inline-flex items-center gap-1 text-indigo-300 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" /> Firebase Secured
            </span>
          </div>
        </div>
      </div>

      {/* Sticky Glassmorphic Institutional Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-xs px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl bg-gradient-to-br from-indigo-900 via-blue-900 to-slate-900 p-0.5 shadow-md shadow-indigo-900/20 flex items-center justify-center">
              <div className="w-full h-full rounded-[14px] flex flex-col items-center justify-center text-white">
                <GraduationCap className="w-6 h-6 text-amber-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-xl font-black text-slate-900 tracking-tight leading-none">
                  Mayur Demo College
                </h1>
                <span className="hidden sm:inline-block text-[10px] font-bold tracking-wider uppercase bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
                  ERP Portal
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 font-medium">
                Unified Academic, Coursework &amp; Attendance Portal &bull; Maharashtra
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => scrollToRef(registerSectionRef)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 hover:text-indigo-700 bg-slate-100 hover:bg-indigo-50 rounded-xl transition"
            >
              <UserCheck className="w-3.5 h-3.5" />
              New Registration
            </button>
            <button
              type="button"
              onClick={() => scrollToRef(loginSectionRef)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 rounded-xl shadow-md shadow-indigo-600/20 transition"
            >
              <Lock className="w-3.5 h-3.5" />
              Portal Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Interactive Hero Showcase */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-950 text-white border-b border-indigo-900/50">
        <div className="absolute inset-0 pointer-events-none opacity-30 bg-[radial-gradient(circle_at_20%_20%,#4f46e5,transparent_45%),radial-gradient(circle_at_80%_80%,#0ea5e9,transparent_45%)]"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Hero Copy & CTAs */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-xs text-xs font-semibold text-indigo-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>NAAC &apos;A&apos; Grade &bull; Digital Campus Management</span>
            </div>

            <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-[1.15]">
              One Intelligent ERP for{' '}
              <span className="bg-gradient-to-r from-sky-300 via-indigo-200 to-amber-200 bg-clip-text text-transparent">
                Students, Faculty &amp; Campus Leaders
              </span>
            </h2>

            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              Manage First Year (FY), Second Year (SY), and Third Year (TY) academics in real time &mdash; from online assignments, practical experiments, and inline Word/PDF grading to timed quizzes and verified fee receipts.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollToRef(loginSectionRef)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-indigo-50 font-bold text-xs sm:text-sm shadow-lg transition cursor-pointer"
              >
                Sign In to Your Portal
                <ArrowRight className="w-4 h-4 text-indigo-600" />
              </button>
              <button
                type="button"
                onClick={() => scrollToRef(registerSectionRef)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs sm:text-sm backdrop-blur-xs transition cursor-pointer"
              >
                Create Verified Account
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 max-w-lg">
              <div className="bg-white/8 border border-white/12 rounded-xl p-3 backdrop-blur-xs">
                <p className="text-base sm:text-lg font-black text-white">FY &bull; SY &bull; TY</p>
                <p className="text-[11px] text-slate-300">Separated Cohorts</p>
              </div>
              <div className="bg-white/8 border border-white/12 rounded-xl p-3 backdrop-blur-xs">
                <p className="text-base sm:text-lg font-black text-sky-300">PDF &amp; Word</p>
                <p className="text-[11px] text-slate-300">Inline File Viewer</p>
              </div>
              <div className="bg-white/8 border border-white/12 rounded-xl p-3 backdrop-blur-xs">
                <p className="text-base sm:text-lg font-black text-emerald-300">Firebase</p>
                <p className="text-[11px] text-slate-300">Verified Identity</p>
              </div>
            </div>
          </div>

          {/* Interactive Role Explorer Widget */}
          <div className="lg:col-span-6">
            <div className="bg-slate-900/75 border border-white/15 rounded-2xl p-5 sm:p-6 shadow-2xl backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Interactive Role Preview
                </span>
                <div className="inline-flex p-1 bg-slate-950/80 border border-white/10 rounded-xl gap-1">
                  {Object.entries(ROLE_SHOWCASE).map(([key, item]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveShowcaseRole(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition cursor-pointer ${activeShowcaseRole === key
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                        }`}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-white/5 border border-white/10 p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className={`inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-gradient-to-r ${currentShowcase.accent} text-white`}>
                      {currentShowcase.badge}
                    </span>
                    <h3 className="text-lg font-bold text-white mt-2">{currentShowcase.label}</h3>
                    <p className="text-xs text-slate-300 mt-1">{currentShowcase.headline}</p>
                  </div>
                </div>

                <ul className="space-y-2 text-xs text-slate-200">
                  {currentShowcase.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
                  {currentShowcase.stats.map((st, idx) => (
                    <div key={idx} className="bg-slate-950/60 rounded-lg px-2.5 py-2 text-center">
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">{st.label}</p>
                      <p className="text-xs font-bold text-white mt-0.5">{st.value}</p>
                    </div>
                  ))}
                </div>

                {activeShowcaseRole !== 'admin' && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setRegRole(activeShowcaseRole);
                        scrollToRef(registerSectionRef);
                      }}
                      className="text-xs font-bold text-sky-300 hover:text-white inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      Register as {activeShowcaseRole === 'teacher' ? 'Faculty' : 'Student'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Interactive Portal Workbench (Registration + Sign In) */}
      <main ref={authSectionRef} className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">

          {/* ================= LEFT COLUMN: New Account Registration + Firebase Verification ================= */}
          <div
            ref={registerSectionRef}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl shadow-lg shadow-slate-200/60 overflow-hidden scroll-mt-24"
          >
            <div className="h-1.5 bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500"></div>
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight">
                      Create New Account
                    </h2>
                    <p className="text-xs text-slate-500">
                      Instant student or faculty onboarding with Firebase Email Verification
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuidelines(!showGuidelines)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-bold transition"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {showGuidelines ? 'Hide Guide' : 'Instructions'}
                </button>
              </div>

              {showGuidelines && (
                <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-4 mb-5 text-xs text-slate-700 space-y-2">
                  <h4 className="font-bold text-indigo-950 flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-indigo-600" /> Registration &amp; Verification Steps
                  </h4>
                  <ul className="list-disc list-inside space-y-1 pl-1 text-slate-600">
                    <li>Select Student or Teacher, fill your department/class details, and use a real email address.</li>
                    <li>Firebase sends a verification link directly to your inbox (check Spam/Promotions if hidden).</li>
                    <li>Click the link and press <strong>I Verified My Email &mdash; Sign In</strong> to enter your portal.</li>
                  </ul>
                </div>
              )}

              {regSuccess && (
                <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  <div>
                    <p className="font-semibold">{regSuccess}</p>
                    <p className="mt-0.5 text-emerald-700">Your email is pre-filled in <strong>ERP Portal Sign In</strong> on the right.</p>
                  </div>
                </div>
              )}

              {regError && (
                <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{regError}</span>
                </div>
              )}

              {regStep === 'verify_link' ? (
                <div className="space-y-4">
                  <div className="p-5 bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 rounded-2xl text-xs text-indigo-950 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-extrabold text-sm">Step 2: Verify Your Email via Firebase</p>
                        <p className="text-[11px] text-indigo-700">Registered Email: <strong>{otpEmail}</strong></p>
                      </div>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{regInfoMsg}</p>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                      <p className="font-bold">Not seeing the email in your Primary inbox?</p>
                      <p>
                        Firebase sends from <strong className="font-mono">noreply@mayur-demo-clg.firebaseapp.com</strong>. Please check your <strong>Spam</strong>, <strong>Promotions</strong>, or search <strong>All Mail</strong> for <code>mayur-demo-clg</code>.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                      <div className="bg-white/80 rounded-lg p-2.5 border border-indigo-100 font-semibold text-emerald-700">
                        1. Account Created
                      </div>
                      <div className="bg-white/80 rounded-lg p-2.5 border border-indigo-200 font-semibold text-indigo-700">
                        2. Click Inbox Link
                      </div>
                      <div className="bg-white/80 rounded-lg p-2.5 border border-slate-200 font-semibold text-slate-600">
                        3. Verify &amp; Enter Portal
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRegStep('form');
                        setRegError('');
                      }}
                      className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
                    >
                      &larr; Change Details
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResendFirebaseRegEmail}
                        className="px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Resend Link
                      </button>
                      <button
                        type="button"
                        disabled={isRegSubmitting}
                        onClick={handleCheckRegFirebaseVerification}
                        className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold rounded-xl text-xs shadow-md transition flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {isRegSubmitting ? 'Checking Verification...' : 'I Verified My Email — Sign In'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="space-y-5">
                  {/* Role & Academic Allocation */}
                  <div className="bg-slate-50/80 border border-slate-200/90 rounded-2xl p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-indigo-600" />
                        Role &amp; Academic Allocation
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">Step 1 of 2</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setRegRole('student')}
                        className={`p-3 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${regRole === 'student'
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                          }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${regRole === 'student' ? 'bg-white/20' : 'bg-indigo-50 text-indigo-600'}`}>
                          <GraduationCap className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold">Student Account</p>
                          <p className={`text-[10px] ${regRole === 'student' ? 'text-indigo-100' : 'text-slate-400'}`}>FY / SY / TY Learner</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRegRole('teacher')}
                        className={`p-3 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${regRole === 'teacher'
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                          }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${regRole === 'teacher' ? 'bg-white/20' : 'bg-emerald-50 text-emerald-600'}`}>
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-extrabold">Teacher Account</p>
                          <p className={`text-[10px] ${regRole === 'teacher' ? 'text-indigo-100' : 'text-slate-400'}`}>Faculty &amp; Evaluator</p>
                        </div>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department</label>
                        <select
                          value={departmentId}
                          onChange={(e) => setDepartmentId(e.target.value)}
                          className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name} ({d.code})
                            </option>
                          ))}
                        </select>
                      </div>

                      {regRole === 'student' ? (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Class Year &amp; Division</label>
                            <select
                              value={classId}
                              onChange={(e) => {
                                const cid = e.target.value;
                                setClassId(cid);
                                const matched = classes.find((c) => String(c.id) === String(cid));
                                if (matched?.department_id) setDepartmentId(String(matched.department_id));
                              }}
                              className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                            >
                              {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.year_code ? `[${c.year_code}] ` : ''}{c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Roll / ERP Number</label>
                            <input
                              type="text"
                              placeholder="e.g. TY-CO-105"
                              value={rollNumber}
                              onChange={(e) => setRollNumber(e.target.value)}
                              className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                            />
                          </div>
                        </>
                      ) : (
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Employee / Faculty ID</label>
                          <input
                            type="text"
                            placeholder="e.g. EMP-CSE-109"
                            value={employeeId}
                            onChange={(e) => setEmployeeId(e.target.value)}
                            className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Personal & Credentials */}
                  <div className="bg-slate-50/80 border border-slate-200/90 rounded-2xl p-4 space-y-3.5">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <User className="w-4 h-4 text-indigo-600" />
                      Personal &amp; Account Credentials
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">First Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Aarav"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Middle Name</label>
                        <input
                          type="text"
                          placeholder="Optional"
                          value={middleName}
                          onChange={(e) => setMiddleName(e.target.value)}
                          className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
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
                          className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-7">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email ID (Verification link sent here) *</label>
                        <input
                          type="email"
                          required
                          placeholder="yourname@gmail.com"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mobile No</label>
                        <div className="flex">
                          <span className="inline-flex items-center px-2.5 text-xs font-semibold text-slate-600 bg-slate-100 border border-r-0 border-slate-200 rounded-l-xl">
                            +91
                          </span>
                          <input
                            type="tel"
                            maxLength="10"
                            placeholder="9876543210"
                            value={regMobile}
                            onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, ''))}
                            className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-r-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Create Password (min 6 chars) *</label>
                        <div className="relative">
                          <input
                            type={showRegPw ? 'text' : 'password'}
                            required
                            minLength={6}
                            placeholder="••••••••"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            className="w-full text-xs p-2.5 pr-9 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPw(!showRegPw)}
                            className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                            title={showRegPw ? 'Hide password' : 'Show password'}
                          >
                            {showRegPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-[11px] font-semibold text-slate-600">Confirm Password *</label>
                          {regConfirmPassword && (
                            <span className={`text-[10px] font-bold ${regPassword === regConfirmPassword ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {regPassword === regConfirmPassword ? 'Matched' : 'Mismatch'}
                            </span>
                          )}
                        </div>
                        <input
                          type={showRegPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          placeholder="••••••••"
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                        />
                      </div>
                    </div>

                    {/* Captcha Verification */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1 items-center">
                      <div className="sm:col-span-5 flex items-center gap-2">
                        <div className="bg-gradient-to-r from-slate-200 via-indigo-100 to-slate-200 border border-slate-300 px-4 py-2 rounded-xl text-sm font-black tracking-widest text-slate-800 select-none shadow-inner font-mono line-through decoration-slate-500">
                          {captchaCode}
                        </div>
                        <button
                          type="button"
                          onClick={generateCaptcha}
                          title="Reload Captcha"
                          className="p-2 text-slate-600 hover:text-indigo-700 bg-white border border-slate-200 rounded-xl transition"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="sm:col-span-7">
                        <input
                          type="text"
                          required
                          placeholder="Enter the Captcha code shown"
                          value={captchaInput}
                          onChange={(e) => setCaptchaInput(e.target.value)}
                          className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none uppercase font-mono tracking-wider"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={isRegSubmitting}
                        className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                      >
                        <Mail className="w-4 h-4" />
                        {isRegSubmitting ? 'Creating Account...' : 'Create Account & Send Verification Link'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* ================= RIGHT COLUMN: ERP Academic Portal Sign In ================= */}
          <div
            ref={loginSectionRef}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl shadow-lg shadow-slate-200/60 overflow-hidden scroll-mt-24"
          >
            <div className="h-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600"></div>
            <div className="p-5 sm:p-7">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight">
                    ERP Portal Sign In
                  </h2>
                  <p className="text-xs text-slate-500">
                    Access your Student, Faculty, or Admin workspace
                  </p>
                </div>
              </div>

              {!loginOtpNeeded && (
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('password');
                      setError('');
                      setOtpLoginSent(false);
                    }}
                    className={`py-2 rounded-lg transition cursor-pointer ${loginMode === 'password'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    Password Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('otp');
                      setError('');
                      setOtpLoginSent(false);
                      setLoginDevOtp('');
                      setLoginOtpCode('');
                    }}
                    className={`py-2 rounded-lg transition cursor-pointer ${loginMode === 'otp'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    Email OTP Login
                  </button>
                </div>
              )}

              {loginSuccessMsg && (
                <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{loginSuccessMsg}</span>
                </div>
              )}

              {error && (
                <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {loginFirebaseUnverified && (
                <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs space-y-2">
                  <p className="font-semibold">Already clicked the verification link in your inbox?</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleCheckLoginVerification}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Check &amp; Sign In
                    </button>
                    <button
                      type="button"
                      onClick={handleResendLoginVerification}
                      className="px-3 py-1.5 bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold rounded-lg text-xs flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Resend Verification Email
                    </button>
                  </div>
                </div>
              )}

              {loginOtpNeeded ? (
                <form onSubmit={handleVerifyLoginOtp} className="space-y-4">
                  {loginDevOtp && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                      <p className="font-bold">Dev Mode OTP (SMTP not configured):</p>
                      <p className="font-mono text-lg font-black tracking-widest mt-0.5">{loginDevOtp}</p>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Enter 6-Digit Email OTP for {email}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={loginOtpCode}
                        onChange={(e) => setLoginOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono font-bold tracking-widest focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || loginOtpCode.length < 6}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold rounded-xl text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isSubmitting ? 'Verifying & Signing In...' : 'Verify OTP & Sign In'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setLoginOtpNeeded(false)}
                    className="w-full text-center text-xs text-slate-500 hover:text-slate-800"
                  >
                    &larr; Back to Sign In
                  </button>
                </form>
              ) : loginMode === 'otp' ? (
                <form
                  onSubmit={otpLoginSent ? handleVerifyEmailOtpLogin : handleSendLoginOtp}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Registered Email ID
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (otpLoginSent) setOtpLoginSent(false);
                        }}
                        placeholder="e.g. yourname@gmail.com"
                        className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                      />
                    </div>
                  </div>

                  {otpLoginSent && (
                    <>
                      {loginDevOtp && (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                          <p className="font-bold">Dev Mode Login OTP (SMTP not configured):</p>
                          <p className="font-mono text-lg font-black tracking-widest mt-0.5">{loginDevOtp}</p>
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Enter 6-Digit Email OTP
                        </label>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                          <input
                            type="text"
                            required
                            maxLength={6}
                            value={loginOtpCode}
                            onChange={(e) => setLoginOtpCode(e.target.value.replace(/\D/g, ''))}
                            placeholder="123456"
                            className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono font-bold tracking-widest focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting || (otpLoginSent && loginOtpCode.length < 6)}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold rounded-xl text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    {isSubmitting
                      ? 'Processing...'
                      : otpLoginSent
                        ? 'Verify OTP & Sign In'
                        : 'Send Login OTP to Email'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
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
                        placeholder="e.g. yourname@gmail.com"
                        className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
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
                        type={showLoginPw ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPw(!showLoginPw)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                        title={showLoginPw ? 'Hide password' : 'Show password'}
                      >
                        {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Remember me</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotModal(true);
                        setForgotStep('email');
                        setForgotErr('');
                        setForgotMsg('');
                      }}
                      className="text-indigo-700 hover:underline font-semibold text-xs"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold rounded-xl text-sm shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    {isSubmitting ? 'Authenticating...' : 'Login to ERP Portal'}
                  </button>

                  <div className="relative my-3">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200"></div>
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase">
                      <span className="bg-white px-2 text-slate-400 font-semibold">Or sign in with Firebase</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleGoogleSignIn}
                    className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                    </svg>
                    Continue with Google
                  </button>
                </form>
              )}

              {/* Collapsible Demo Credentials Reference (fills ONLY when user clicks a chip) */}
              <div className="mt-5 pt-4 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => setShowDemoInfo(!showDemoInfo)}
                  className="text-[11px] font-semibold text-slate-500 hover:text-indigo-700 underline"
                >
                  {showDemoInfo ? 'Hide Demo Credentials' : 'View Demo Account Credentials (Optional)'}
                </button>
                {showDemoInfo && (
                  <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 text-left space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Click any role to fill into Sign In form
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {[
                        { label: 'Admin', mail: 'admin@college.edu', pw: 'Admin@123' },
                        { label: 'Teacher', mail: 'teacher.sharma@college.edu', pw: 'Teacher@123' },
                        { label: 'Student', mail: 'student.aarav@college.edu', pw: 'Student@123' }
                      ].map((demo) => (
                        <button
                          key={demo.label}
                          type="button"
                          onClick={() => {
                            setLoginMode('password');
                            setEmail(demo.mail);
                            setPassword(demo.pw);
                            setError('');
                            setLoginSuccessMsg(`Filled ${demo.label} demo credentials. Click Login to continue.`);
                          }}
                          className="flex items-center justify-between px-2.5 py-1.5 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-lg text-left transition cursor-pointer"
                        >
                          <span className="font-mono text-[11px]">
                            <strong>{demo.label}:</strong> {demo.mail}
                          </span>
                          <span className="text-[10px] font-bold text-indigo-600">Fill &rarr;</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-500">
                <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
                <span>Helpdesk: <strong className="text-slate-700">0250-2338234</strong></span>
                <span>&bull;</span>
                <span className="font-semibold text-slate-700">erp@mayurdemoclg.edu.in</span>
              </div>
            </div>
          </div>

        </div>

        {/* Interactive Campus Modules Showcase */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                Digital Campus Architecture
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
                Everything You Need in One Portal
              </h3>
            </div>
            <p className="text-xs text-slate-500 max-w-md">
              Select a module card below to explore how students, teachers, and administrators collaborate across academic years.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CAMPUS_MODULES.map((mod) => {
              const Icon = mod.icon;
              const isSelected = activeModuleId === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModuleId(mod.id)}
                  className={`text-left p-4 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-3 ${isSelected
                      ? 'border-indigo-500 bg-indigo-50/50 shadow-md shadow-indigo-500/10 ring-1 ring-indigo-500/30'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${mod.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                      {mod.tag}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">{mod.title}</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-3">
                      {mod.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {activeModule && (
            <div className="mt-5 p-4 rounded-xl bg-slate-900 text-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <Award className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <span className="font-bold text-white">{activeModule.title}:</span>{' '}
                  <span className="text-slate-300">{activeModule.summary}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => scrollToRef(loginSectionRef)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold shrink-0 inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                Open Portal <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <h3 className="text-base font-extrabold text-slate-900 mb-1.5">Password Recovery</h3>
            <p className="text-xs text-slate-500 mb-4">
              {forgotStep === 'email'
                ? 'Enter your registered Email ID to receive a Firebase password reset link (or local OTP for campus accounts).'
                : `Enter the OTP sent to ${forgotEmail} and choose a new password.`}
            </p>

            {forgotErr && (
              <div className="mb-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs">
                {forgotErr}
              </div>
            )}
            {forgotMsg && (
              <div className="mb-3 p-2.5 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-xs">
                {forgotMsg}
              </div>
            )}
            {forgotDevOtp && forgotStep === 'reset' && (
              <div className="mb-3 p-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs">
                Dev Mode OTP: <strong className="font-mono">{forgotDevOtp}</strong>
              </div>
            )}

            {forgotStep === 'email' ? (
              <input
                type="email"
                placeholder="e.g. yourname@gmail.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-200 rounded-xl mb-4 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none"
              />
            ) : (
              <div className="space-y-3 mb-4">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="6-digit OTP"
                  value={forgotOtp}
                  onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-mono font-bold tracking-widest focus:border-indigo-500 outline-none"
                />
                <input
                  type="password"
                  minLength={6}
                  placeholder="New Password (min 6 chars)"
                  value={forgotNewPw}
                  onChange={(e) => setForgotNewPw(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:border-indigo-500 outline-none"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  setForgotMsg('');
                  setForgotErr('');
                }}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl"
              >
                Close
              </button>
              {forgotStep === 'email' ? (
                <button
                  type="button"
                  disabled={isForgotLoading}
                  onClick={handleSendForgotOtp}
                  className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl shadow-sm disabled:opacity-60"
                >
                  {isForgotLoading ? 'Sending...' : 'Send Reset Link'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isForgotLoading}
                  onClick={handleResetPasswordWithOtp}
                  className="px-4 py-2 text-xs font-bold bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl shadow-sm disabled:opacity-60"
                >
                  {isForgotLoading ? 'Resetting...' : 'Reset Password'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Institutional Footer */}
      <footer className="bg-slate-950 text-slate-400 text-xs py-6 px-4 border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div>
            <p className="text-slate-100 font-bold">
              Mayur Demo College (Mayur Demo Clg)
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Main Academic Campus, Maharashtra &bull; Unified Academic &amp; Student ERP Portal
            </p>
          </div>
          <div className="text-[11px] text-slate-400 flex flex-wrap justify-center gap-3">
            <span className="text-slate-300 font-medium">Firebase Verified Auth</span>
            <span>&bull;</span>
            <span className="text-slate-300 font-medium">FY / SY / TY Management</span>
            <span>&bull;</span>
            <span className="text-slate-300 font-medium">&copy; 2026 Mayur Demo Clg</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Login;
