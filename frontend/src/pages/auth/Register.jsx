import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import {
  auth,
  googleProvider,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  updateProfile
} from '../../firebase';
import { GraduationCap, ArrowRight, AlertCircle, CheckCircle, Mail, RefreshCw } from 'lucide-react';

const Register = () => {
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'student',
    roll_number: '',
    employee_id: '',
    department_id: '',
    class_id: '',
    semester: 1,
    division: 'A',
  });
  const [departments, setDepartments] = useState([]);
  const [classes, setClasses] = useState([]);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Firebase email verification step
  const [verifyStep, setVerifyStep] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState('');
  const [verifyMessage, setVerifyMessage] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const { firebaseAuth } = useAuth();
  const navigate = useNavigate();

  const formatFirebaseError = (err) => {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') return 'This email is already registered with Firebase. Please sign in or reset your password.';
    if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
    if (code === 'auth/weak-password') return 'Password must be at least 6 characters long.';
    if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait a minute and try again.';
    if (code === 'auth/popup-closed-by-user') return 'Google sign-in popup was closed before completing.';
    if (code === 'auth/operation-not-allowed') return 'Enable Email/Password & Google Sign-In in Firebase Console -> Authentication -> Sign-in method.';
    if (code.includes('api-key-not-valid')) return 'Firebase API key is missing or invalid. Set VITE_FIREBASE_API_KEY in Vercel Environment Variables (and Redeploy) or in frontend/.env.local.';
    return err?.response?.data?.error || err?.message || 'Registration failed.';
  };

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [deptRes, classRes] = await Promise.all([
          api.get('/admin/departments'),
          api.get('/admin/classes')
        ]);
        setDepartments(deptRes.data || []);
        setClasses(classRes.data || []);
        if (deptRes.data.length > 0) {
          const firstClass = classRes.data[0];
          setFormData((prev) => ({
            ...prev,
            department_id: firstClass?.department_id || deptRes.data[0].id,
            class_id: firstClass?.id || '',
            semester: firstClass?.semester || 1,
            division: firstClass?.division || 'A'
          }));
        }
      } catch (err) {
        console.error('Failed to load metadata', err);
      }
    };
    fetchMetadata();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    let fbUser = null;
    try {
      const normalizedEmail = formData.email.trim().toLowerCase();
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, formData.password);
      fbUser = cred.user;
      if (formData.full_name.trim()) {
        await updateProfile(fbUser, { displayName: formData.full_name.trim() });
      }
      await sendEmailVerification(fbUser, {
        url: `${window.location.origin}/login`,
        handleCodeInApp: false
      });

      const idToken = await fbUser.getIdToken(true);
      try {
        const res = await firebaseAuth({
          id_token: idToken,
          mode: 'register',
          full_name: formData.full_name.trim(),
          role: formData.role,
          department_id: formData.department_id ? Number(formData.department_id) : undefined,
          class_id: formData.role === 'student' && formData.class_id ? Number(formData.class_id) : undefined,
          roll_number: formData.role === 'student' ? formData.roll_number.trim() : undefined,
          employee_id: formData.role === 'teacher' ? formData.employee_id.trim() : undefined,
        });
        if (res?.user) {
          navigate(res.user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard');
          return;
        }
      } catch (backendErr) {
        if (backendErr.response?.status === 403 && backendErr.response?.data?.requires_verification) {
          setVerifyStep(true);
          setVerifyEmail(normalizedEmail);
          setVerifyMessage(
            backendErr.response.data.error ||
            `Firebase verification link sent to ${normalizedEmail}. Open your inbox and click the link.`
          );
          return;
        }
        if (fbUser) await fbUser.delete().catch(() => { });
        throw backendErr;
      }
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    setError('');
    setIsVerifying(true);
    try {
      const fbUser = auth.currentUser;
      if (!fbUser) {
        setError('Session expired. Please go to Sign In once you click the verification link in your inbox.');
        return;
      }
      await fbUser.reload();
      if (!fbUser.emailVerified) {
        setError('Email is not verified yet. Please click the verification link in your email (check Spam too), then click Check & Sign In.');
        return;
      }
      const idToken = await fbUser.getIdToken(true);
      const res = await firebaseAuth({
        id_token: idToken,
        mode: 'register',
        full_name: formData.full_name.trim(),
        role: formData.role,
        department_id: formData.department_id ? Number(formData.department_id) : undefined,
        class_id: formData.role === 'student' && formData.class_id ? Number(formData.class_id) : undefined,
        roll_number: formData.role === 'student' ? formData.roll_number.trim() : undefined,
        employee_id: formData.role === 'teacher' ? formData.employee_id.trim() : undefined,
      });
      if (res?.user) {
        navigate(res.user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard');
      }
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    try {
      if (!auth.currentUser) {
        setError('Please sign in on the Login page to resend the verification link.');
        return;
      }
      await sendEmailVerification(auth.currentUser, {
        url: `${window.location.origin}/login`,
        handleCodeInApp: false
      });
      setVerifyMessage(`Fresh verification link sent to ${verifyEmail}. Check Inbox, Spam, or search "mayur-demo-clg".`);
    } catch (err) {
      setError(formatFirebaseError(err));
    }
  };

  const handleGoogleRegister = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken(true);
      const res = await firebaseAuth({
        id_token: idToken,
        mode: 'google',
        role: formData.role,
        full_name: cred.user.displayName || undefined,
        department_id: formData.department_id ? Number(formData.department_id) : undefined,
        class_id: formData.role === 'student' && formData.class_id ? Number(formData.class_id) : undefined,
        roll_number: formData.role === 'student' && formData.roll_number.trim() ? formData.roll_number.trim() : undefined,
        employee_id: formData.role === 'teacher' && formData.employee_id.trim() ? formData.employee_id.trim() : undefined,
      });
      if (res?.user) {
        navigate(res.user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard');
      }
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 p-4 sm:p-6">
      <div className="w-full max-w-lg">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-purple-600 shadow-xl shadow-indigo-500/30 text-white mb-3">
            <GraduationCap className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">
            {verifyStep ? 'Verify Your Email' : 'Create College Account'}
          </h1>
          <p className="text-slate-400 text-xs mt-1">
            {verifyStep
              ? 'Click the Firebase verification link sent to your email address'
              : 'Register as a student or teacher with Firebase Authentication'}
          </p>
        </div>

        <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-2xl border border-white/20">
          {error && (
            <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {verifyStep ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 space-y-1.5">
                <p className="font-bold flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-indigo-600" />
                  {verifyMessage}
                </p>
                <p className="text-[11px] text-indigo-700">
                  Email: <strong>{verifyEmail}</strong>
                </p>
                <p className="text-[11px] text-slate-600">
                  Open your inbox (check Spam too), click the verification link, then press the button below.
                </p>
              </div>

              <button
                type="button"
                disabled={isVerifying}
                onClick={handleCheckVerification}
                className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <CheckCircle className="w-4 h-4" />
                {isVerifying ? 'Checking Verification...' : 'I Verified My Email — Sign In'}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => setVerifyStep(false)}
                  className="text-slate-500 hover:text-slate-800 font-medium"
                >
                  &larr; Edit Registration Details
                </button>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Resend Link
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              {/* Role selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select Role</label>
                <div className="grid grid-cols-2 gap-2">
                  {['student', 'teacher'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setFormData({ ...formData, role: r })}
                      className={`py-2 text-xs font-semibold rounded-xl capitalize transition border ${formData.role === r
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    name="full_name"
                    required
                    value={formData.full_name}
                    onChange={handleChange}
                    placeholder="e.g. John Doe"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="you@gmail.com"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 6 chars)</label>
                <input
                  type="password"
                  name="password"
                  required
                  minLength={6}
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Choose a strong password"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {formData.role === 'student' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Roll Number</label>
                    <input
                      type="text"
                      name="roll_number"
                      value={formData.roll_number}
                      onChange={handleChange}
                      placeholder="e.g. TY-CO-101"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Class</label>
                    <select
                      name="class_id"
                      value={formData.class_id}
                      onChange={(e) => {
                        const cid = e.target.value;
                        const matched = classes.find((c) => String(c.id) === String(cid));
                        setFormData((prev) => ({
                          ...prev,
                          class_id: cid,
                          department_id: matched?.department_id || prev.department_id,
                          semester: matched?.semester || prev.semester,
                          division: matched?.division || prev.division
                        }));
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.year_code ? `[${c.year_code}] ` : ''}{c.name} (Sem {c.semester})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {formData.role === 'teacher' && (
                <div className="pt-2 border-t border-slate-100">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Employee / Faculty ID</label>
                  <input
                    type="text"
                    name="employee_id"
                    value={formData.employee_id}
                    onChange={handleChange}
                    placeholder="e.g. EMP-CSE-109"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              {departments.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                  <select
                    name="department_id"
                    value={formData.department_id}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-semibold text-sm shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 transition mt-2 disabled:opacity-70"
              >
                {isSubmitting ? 'Creating Account...' : 'Create Account & Send Verification Link'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleGoogleRegister}
                className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl font-semibold text-xs shadow-xs flex items-center justify-center gap-2 transition disabled:opacity-70"
              >
                Continue with Google
              </button>
            </form>
          )}

          <div className="mt-5 text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-800">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
