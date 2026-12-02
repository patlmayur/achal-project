import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import {
  User,
  Mail,
  Phone,
  Calendar,
  MapPin,
  GraduationCap,
  Save,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Camera,
  Upload,
  PenTool,
  Trash2,
  RefreshCcw,
  FileCheck,
  Award,
  Sparkles,
  Info
} from 'lucide-react';

const getMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `http://127.0.0.1:5000${url.startsWith('/') ? '' : '/'}${url}`;
};

const StudentProfilePage = () => {
  const { user, updateUserProfile } = useAuth();
  const [profileData, setProfileData] = useState({
    full_name: '',
    roll_number: '',
    prn: '',
    college_email: '',
    email: '',
    mobile_number: '',
    dob: '',
    gender: 'Male',
    permanent_address: '',
    current_address: '',
    parent_name: '',
    parent_contact: '',
    department_name: '',
    class_name: '',
    academic_year: '',
    semester: 1,
    division: 'A',
    admission_year: 2023,
    completion_pct: 0,
    photo_url: '',
    signature_url: ''
  });

  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Profile Photo state
  const [selectedPhotoFile, setSelectedPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const photoInputRef = useRef(null);

  // Digital Signature state
  const [sigMode, setSigMode] = useState('draw'); // 'draw' | 'upload'
  const [selectedSigFile, setSelectedSigFile] = useState(null);
  const [sigFilePreview, setSigFilePreview] = useState('');
  const [isUploadingSig, setIsUploadingSig] = useState(false);
  const sigFileInputRef = useRef(null);

  // Canvas drawing state
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    if (user) {
      const sp = user.student_profile || {};
      setProfileData({
        full_name: user.full_name || '',
        roll_number: sp.roll_number || '',
        prn: sp.prn || '',
        college_email: sp.college_email || user.email || '',
        email: user.email || '',
        mobile_number: sp.mobile_number || '',
        dob: sp.dob || '',
        gender: sp.gender || 'Male',
        permanent_address: sp.permanent_address || '',
        current_address: sp.current_address || '',
        parent_name: sp.parent_name || '',
        parent_contact: sp.parent_contact || '',
        department_name: sp.department_name || 'Computer Science & Engineering',
        class_name: sp.class_name || 'CSE 3rd Year - Div A',
        academic_year: sp.academic_year || '2025-2026',
        semester: sp.semester || 5,
        division: sp.division || 'A',
        admission_year: sp.admission_year || 2023,
        completion_pct: sp.completion_pct || 0,
        photo_url: sp.photo_url || '',
        signature_url: sp.signature_url || ''
      });
      if (sp.photo_url) {
        setPhotoPreview(sp.photo_url);
      }
    }
  }, [user]);

  // Canvas setup
  useEffect(() => {
    if (sigMode === 'draw' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
  }, [sigMode]);

  const handleChange = (e) => {
    setProfileData({ ...profileData, [e.target.name]: e.target.value });
  };

  // ================= Handle Photo Upload =================
  const handlePhotoSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select a valid image file (JPG, PNG, or WebP).');
        return;
      }
      setSelectedPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadPhoto = async () => {
    if (!selectedPhotoFile) return;
    setIsUploadingPhoto(true);
    setMessage('');
    setError('');

    const formData = new FormData();
    formData.append('photo', selectedPhotoFile);

    try {
      const res = await api.post('/student/upload-photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      updateUserProfile(res.data.user);
      const sp = res.data.user.student_profile || {};
      setProfileData((prev) => ({
        ...prev,
        photo_url: sp.photo_url,
        completion_pct: sp.completion_pct || prev.completion_pct
      }));
      setPhotoPreview(sp.photo_url);
      setSelectedPhotoFile(null);
      setMessage('Profile photograph uploaded and verified successfully!');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to upload photograph');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!window.confirm('Are you sure you want to remove your profile photo?')) return;
    setIsUploadingPhoto(true);
    setMessage('');
    setError('');

    try {
      const res = await api.delete('/student/remove-photo');
      updateUserProfile(res.data.user);
      const sp = res.data.user.student_profile || {};
      setProfileData((prev) => ({
        ...prev,
        photo_url: '',
        completion_pct: sp.completion_pct || prev.completion_pct
      }));
      setPhotoPreview('');
      setSelectedPhotoFile(null);
      setMessage('Profile photo removed.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to remove photo');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // ================= Canvas Drawing Events =================
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  // ================= Save Signature =================
  const handleSaveDrawnSignature = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) {
      setError('Please sign inside the canvas pad before saving.');
      return;
    }
    setIsUploadingSig(true);
    setMessage('');
    setError('');

    const dataUrl = canvas.toDataURL('image/png');

    try {
      const res = await api.post('/student/upload-signature', { signature: dataUrl });
      updateUserProfile(res.data.user);
      const sp = res.data.user.student_profile || {};
      setProfileData((prev) => ({
        ...prev,
        signature_url: sp.signature_url,
        completion_pct: sp.completion_pct || prev.completion_pct
      }));
      clearCanvas();
      setMessage('Digital signature recorded and attached to student dossier!');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save digital signature');
    } finally {
      setIsUploadingSig(false);
    }
  };

  const handleSigFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select a valid image file (PNG or JPG).');
        return;
      }
      setSelectedSigFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setSigFilePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadSigFile = async () => {
    if (!selectedSigFile) return;
    setIsUploadingSig(true);
    setMessage('');
    setError('');

    const formData = new FormData();
    formData.append('signature', selectedSigFile);

    try {
      const res = await api.post('/student/upload-signature', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      updateUserProfile(res.data.user);
      const sp = res.data.user.student_profile || {};
      setProfileData((prev) => ({
        ...prev,
        signature_url: sp.signature_url,
        completion_pct: sp.completion_pct || prev.completion_pct
      }));
      setSelectedSigFile(null);
      setSigFilePreview('');
      setMessage('Scanned signature uploaded and verified successfully!');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to upload signature file');
    } finally {
      setIsUploadingSig(false);
    }
  };

  const handleRemoveSignature = async () => {
    if (!window.confirm('Are you sure you want to remove your digital signature?')) return;
    setIsUploadingSig(true);
    setMessage('');
    setError('');

    try {
      const res = await api.delete('/student/remove-signature');
      updateUserProfile(res.data.user);
      const sp = res.data.user.student_profile || {};
      setProfileData((prev) => ({
        ...prev,
        signature_url: '',
        completion_pct: sp.completion_pct || prev.completion_pct
      }));
      setMessage('Digital signature removed.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to remove signature');
    } finally {
      setIsUploadingSig(false);
    }
  };

  // ================= General Profile Save =================
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage('');
    setError('');

    try {
      const res = await api.put('/auth/profile', profileData);
      updateUserProfile(res.data.user);
      const sp = res.data.user.student_profile || {};
      setProfileData((prev) => ({
        ...prev,
        completion_pct: sp.completion_pct || prev.completion_pct
      }));
      setMessage('Student profile and contact records synchronized successfully!');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded uppercase">
            Mayur Demo Clg ERP Student Dossier
          </span>
          <span className="text-xs text-slate-500 font-medium">Session 2026-2027</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight mt-1">
          Student Profile & Identity Credentials
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage your verified student credentials, passport photograph, digital signature, and personal records.
        </p>
      </div>

      {/* Progress & Identity Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
          {/* Avatar / Photo Display */}
          <div className="relative group">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-900 via-indigo-900 to-slate-900 text-white font-black text-2xl flex items-center justify-center shadow-md overflow-hidden border-2 border-slate-200">
              {photoPreview ? (
                <img
                  src={getMediaUrl(photoPreview)}
                  alt={profileData.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                profileData.full_name?.charAt(0) || 'S'
              )}
            </div>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 p-1.5 bg-[#71badd] hover:bg-[#5da7cb] text-slate-900 rounded-lg shadow-sm border border-white transition"
              title="Upload / Change Photo"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <div className="flex items-center gap-2 justify-center sm:justify-start">
              <h2 className="text-lg font-bold text-slate-800">{profileData.full_name}</h2>
              <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified Student
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Roll No: <strong className="text-slate-800 font-mono">{profileData.roll_number}</strong> • PRN: <strong className="text-slate-800 font-mono">{profileData.prn || 'Pending'}</strong>
            </p>
            <p className="text-[11px] text-blue-800 font-semibold mt-0.5">
              {profileData.department_name} • {profileData.class_name}
            </p>
          </div>
        </div>

        {/* Completion Bar */}
        <div className="w-full md:w-64 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div className="flex justify-between items-center text-xs font-bold mb-1.5">
            <span className="text-slate-600">Dossier Completion</span>
            <span className="text-blue-900 font-mono">{profileData.completion_pct}%</span>
          </div>
          <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-blue-700 to-[#71badd] h-full rounded-full transition-all duration-700"
              style={{ width: `${profileData.completion_pct}%` }}
            ></div>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Photo & signature required for hall tickets</p>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-semibold animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ================= SECTION: Profile Photo & Digital Signature Upload ================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* CARD 1: Profile Photo */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#71badd]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Student Profile Photograph
              </h3>
            </div>
            {profileData.photo_url && (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                Photo Uploaded
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            {/* Image Preview Box */}
            <div className="w-28 h-32 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0 relative group">
              {photoPreview ? (
                <img
                  src={getMediaUrl(photoPreview)}
                  alt="Student Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-2 text-slate-400">
                  <User className="w-8 h-8 mx-auto mb-1 opacity-50" />
                  <span className="text-[10px] block">No Photo</span>
                </div>
              )}
            </div>

            <div className="space-y-2 flex-1 text-xs">
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Upload a recent, color passport-size photograph with plain white or light background.
              </p>
              <p className="text-[10px] text-slate-400">
                Formats: <strong>JPG, PNG, WebP</strong> (Max: 5MB)
              </p>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg, image/webp"
                onChange={handlePhotoSelect}
                className="hidden"
              />

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs flex items-center gap-1.5 transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Browse Image
                </button>

                {selectedPhotoFile && (
                  <button
                    type="button"
                    disabled={isUploadingPhoto}
                    onClick={handleUploadPhoto}
                    className="py-1.5 px-3 bg-[#71badd] hover:bg-[#5ca6ca] text-slate-900 font-bold rounded-lg text-xs flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isUploadingPhoto ? 'Uploading...' : 'Save Photo'}
                  </button>
                )}

                {profileData.photo_url && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    disabled={isUploadingPhoto}
                    className="py-1.5 px-2.5 text-rose-600 hover:bg-rose-50 rounded-lg text-xs font-semibold flex items-center gap-1 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* CARD 2: Digital Signature */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <PenTool className="w-4 h-4 text-[#71badd]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Official Digital Signature
              </h3>
            </div>
            {profileData.signature_url && (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                Signature Affixed
              </span>
            )}
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <button
              type="button"
              onClick={() => setSigMode('draw')}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition flex items-center gap-1.5 ${sigMode === 'draw'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
            >
              <PenTool className="w-3 h-3" />
              Draw on Pad
            </button>
            <button
              type="button"
              onClick={() => setSigMode('upload')}
              className={`px-3 py-1 text-xs font-bold rounded-lg transition flex items-center gap-1.5 ${sigMode === 'upload'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
            >
              <Upload className="w-3 h-3" />
              Upload Scanned Sign
            </button>
          </div>

          {/* Mode 1: Interactive Canvas Signature Pad */}
          {sigMode === 'draw' && (
            <div className="space-y-3">
              <div className="relative border-2 border-dashed border-slate-300 rounded-xl bg-slate-50/60 overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={420}
                  height={130}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="w-full h-28 cursor-crosshair touch-none bg-white"
                />
                {!hasDrawn && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-300 text-xs font-semibold">
                    Sign inside this box with your mouse or stylus
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="py-1 px-2.5 text-slate-600 hover:bg-slate-100 rounded text-xs flex items-center gap-1 transition"
                >
                  <RefreshCcw className="w-3 h-3" /> Clear Pad
                </button>

                <button
                  type="button"
                  disabled={!hasDrawn || isUploadingSig}
                  onClick={handleSaveDrawnSignature}
                  className="py-1.5 px-3 bg-[#71badd] hover:bg-[#5ca6ca] text-slate-900 font-bold rounded-lg text-xs flex items-center gap-1.5 transition disabled:opacity-40"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isUploadingSig ? 'Saving...' : 'Save Drawn Signature'}
                </button>
              </div>
            </div>
          )}

          {/* Mode 2: Upload Scanned Signature Image */}
          {sigMode === 'upload' && (
            <div className="space-y-3 text-xs">
              <input
                ref={sigFileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg, image/webp"
                onChange={handleSigFileSelect}
                className="hidden"
              />

              <div className="border-2 border-dashed border-slate-300 rounded-xl p-4 bg-slate-50 text-center">
                {sigFilePreview ? (
                  <div className="space-y-2">
                    <img
                      src={sigFilePreview}
                      alt="Signature Preview"
                      className="max-h-20 mx-auto object-contain bg-white p-1 rounded border border-slate-200"
                    />
                    <p className="text-[11px] text-slate-500">{selectedSigFile?.name}</p>
                  </div>
                ) : (
                  <div>
                    <PenTool className="w-6 h-6 mx-auto mb-1 text-slate-400" />
                    <p className="text-slate-600 font-medium">Select a scanned signature image</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">PNG or JPG with clean white background</p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => sigFileInputRef.current?.click()}
                  className="py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs flex items-center gap-1.5 transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Browse Sign
                </button>

                {selectedSigFile && (
                  <button
                    type="button"
                    disabled={isUploadingSig}
                    onClick={handleUploadSigFile}
                    className="py-1.5 px-3 bg-[#71badd] hover:bg-[#5ca6ca] text-slate-900 font-bold rounded-lg text-xs flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isUploadingSig ? 'Uploading...' : 'Save Signature'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Active Stored Signature Display */}
          {profileData.signature_url && (
            <div className="mt-3 p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-24 bg-white border border-slate-200 rounded flex items-center justify-center p-1 overflow-hidden">
                  <img
                    src={getMediaUrl(profileData.signature_url)}
                    alt="Active Signature"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-700">Active Credential Sign</p>
                  <p className="text-[10px] text-slate-400">Attached to Exam & Hall Tickets</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRemoveSignature}
                disabled={isUploadingSig}
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg text-xs transition"
                title="Remove signature"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

      </div>

      {/* Profile Form for Academic and Personal Records */}
      <form onSubmit={handleSaveProfile} className="space-y-6">

        {/* Section 1: Academic Enrollment (Admin Verified) */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4 text-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4 text-[#71badd]" />
            1. Institutional Registration & Academic Record
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Roll Number</label>
              <input
                type="text"
                readOnly
                value={profileData.roll_number}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl font-mono text-slate-600 cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">PRN / Enrollment Number</label>
              <input
                type="text"
                name="prn"
                value={profileData.prn}
                onChange={handleChange}
                placeholder="e.g. PRN2023001845"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-700 focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Admission Year</label>
              <input
                type="number"
                readOnly
                value={profileData.admission_year}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-600 cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department</label>
              <input
                type="text"
                readOnly
                value={profileData.department_name}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-600 cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class / Division</label>
              <input
                type="text"
                readOnly
                value={`${profileData.class_name} (Div ${profileData.division})`}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-600 cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Current Semester</label>
              <input
                type="text"
                readOnly
                value={`Semester ${profileData.semester} (${profileData.academic_year})`}
                className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-600 cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Personal Details & Contact */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4 text-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <User className="w-4 h-4 text-[#71badd]" />
            2. Personal & Contact Information
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name (as per HSC record)</label>
              <input
                type="text"
                name="full_name"
                value={profileData.full_name}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                name="dob"
                value={profileData.dob}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Gender</label>
              <select
                name="gender"
                value={profileData.gender}
                onChange={handleChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mobile Contact Number</label>
              <input
                type="text"
                name="mobile_number"
                value={profileData.mobile_number}
                onChange={handleChange}
                placeholder="+91 98765 43210"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">College Email Address</label>
              <input
                type="email"
                name="college_email"
                value={profileData.college_email}
                onChange={handleChange}
                placeholder="student@college.edu"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Permanent Residential Address</label>
              <textarea
                rows={2}
                name="permanent_address"
                value={profileData.permanent_address}
                onChange={handleChange}
                placeholder="House No, Street, City, State, PIN"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Current / Local Hostel Address</label>
              <textarea
                rows={2}
                name="current_address"
                value={profileData.current_address}
                onChange={handleChange}
                placeholder="Hostel Room / Local Residence Address"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Parent / Guardian Information */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4 text-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#71badd]" />
            3. Parent / Guardian Contact Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Parent / Guardian Name</label>
              <input
                type="text"
                name="parent_name"
                value={profileData.parent_name}
                onChange={handleChange}
                placeholder="Father / Mother / Guardian Full Name"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Emergency Contact Number</label>
              <input
                type="text"
                name="parent_contact"
                value={profileData.parent_contact}
                onChange={handleChange}
                placeholder="+91 98111 22334"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-medium focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Save Action */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 bg-[#71badd] hover:bg-[#5da7cb] text-slate-900 rounded-xl font-bold text-xs shadow-sm flex items-center gap-2 transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Synchronizing Profile...' : 'Save & Synchronize Dossier'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default StudentProfilePage;
