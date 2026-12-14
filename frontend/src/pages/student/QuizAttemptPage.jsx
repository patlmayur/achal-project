import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Modal from '../../components/common/Modal';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Award,
  Camera,
  ShieldCheck,
  ShieldAlert,
  VideoOff,
  Activity,
  Eye
} from 'lucide-react';

const QuizAttemptPage = () => {
  const { quizId } = useParams();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({}); // { [question_id]: selected_option_id }
  const [timeLeft, setTimeLeft] = useState(null); // seconds
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [resultModal, setResultModal] = useState(null);

  // Biometric camera & movement/action proctoring state
  const [biometricVerified, setBiometricVerified] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isCheckingCamera, setIsCheckingCamera] = useState(false);
  const [motionScore, setMotionScore] = useState(0);
  const [warnings, setWarnings] = useState([]);
  const [activeWarningBanner, setActiveWarningBanner] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const prevFrameRef = useRef(null);
  const darkCountRef = useRef(0);
  const lastCooldownRef = useRef({});
  const warningsRef = useRef([]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const reportWarning = useCallback(
    async (eventType, label, severity = 'warning', details = '') => {
      const now = Date.now();
      const lastTs = lastCooldownRef.current[eventType] || 0;
      if (now - lastTs < 5500) return; // debounce rapid duplicates
      lastCooldownRef.current[eventType] = now;

      const newWarn = {
        event_type: eventType,
        label,
        severity,
        details,
        timestamp: new Date().toISOString()
      };

      setWarnings((prev) => {
        const next = [...prev, newWarn];
        warningsRef.current = next;
        return next;
      });
      setActiveWarningBanner({ ...newWarn, count: warningsRef.current.length });

      try {
        await api.post(`/quizzes/${quizId}/proctoring-event`, {
          event_type: eventType,
          label,
          severity,
          details
        });
      } catch (err) {
        console.error('Failed to report proctoring event', err);
      }
    },
    [quizId]
  );

  // Initial quiz metadata fetch (does not start timer until biometric camera is opened)
  useEffect(() => {
    const fetchQuizMeta = async () => {
      try {
        setLoading(true);
        setLoadError('');
        const qRes = await api.get(`/quizzes/${quizId}`);
        setQuiz(qRes.data);
      } catch (err) {
        setLoadError(err.response?.data?.error || 'Failed to load quiz');
      } finally {
        setLoading(false);
      }
    };
    fetchQuizMeta();
    return () => {
      stopCameraStream();
    };
  }, [quizId, stopCameraStream]);

  // Attach active webcam stream whenever video element mounts or switches views
  useEffect(() => {
    if (videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.play().catch(() => { });
    }
  }, [cameraActive, biometricVerified]);

  const handleEnableCamera = async () => {
    setCameraError('');
    setIsCheckingCamera(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Your browser does not support webcam access required for biometric proctoring.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
        audio: false
      });
      streamRef.current = stream;
      setCameraActive(true);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          setCameraActive(false);
          if (!resultModal) {
            reportWarning(
              'camera_stopped',
              'Webcam was disconnected or turned off during the test',
              'critical'
            );
          }
        };
      }
    } catch (err) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Please allow camera access in your browser to start this test.'
          : 'Unable to open webcam. Connect a camera and allow permission to proceed.'
      );
    } finally {
      setIsCheckingCamera(false);
    }
  };

  const handleConfirmBiometricAndStart = async () => {
    if (!cameraActive || !streamRef.current) {
      setCameraError('Please turn on your camera first.');
      return;
    }
    setIsCheckingCamera(true);
    setCameraError('');
    try {
      const startRes = await api.post(`/quizzes/${quizId}/start`, { camera_verified: true });
      const rem = startRes.data?.remaining_seconds;
      setTimeLeft(typeof rem === 'number' ? rem : (quiz?.duration_minutes || 20) * 60);

      // Sync any prior logged warnings on resumed attempt
      const existingLogs = startRes.data?.attempt?.proctoring_logs;
      if (Array.isArray(existingLogs)) {
        const warnOnly = existingLogs.filter((l) => l.severity !== 'info');
        setWarnings(warnOnly);
        warningsRef.current = warnOnly;
      }

      await api.post(`/quizzes/${quizId}/proctoring-event`, {
        event_type: 'camera_verified',
        label: 'Biometric webcam check verified before test start',
        severity: 'info',
        camera_verified: true
      }).catch(() => { });

      setBiometricVerified(true);
    } catch (err) {
      setLoadError(err.response?.data?.error || 'Could not start quiz attempt');
      stopCameraStream();
    } finally {
      setIsCheckingCamera(false);
    }
  };

  // Real-time webcam movement & lens-obstruction detector
  useEffect(() => {
    if (!biometricVerified || !cameraActive || resultModal) return;

    if (!canvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 48;
      canvasRef.current = c;
    }

    const interval = setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2) return;

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const pixelCount = canvas.width * canvas.height;

      let totalLuma = 0;
      let changedPixels = 0;
      const prev = prevFrameRef.current;
      const currLuma = new Uint8Array(pixelCount);

      for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
        const luma = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
        currLuma[p] = luma;
        totalLuma += luma;
        if (prev && Math.abs(luma - prev[p]) > 28) {
          changedPixels += 1;
        }
      }

      const avgLuma = totalLuma / pixelCount;
      const motionPct = prev ? Math.round((changedPixels / pixelCount) * 100) : 0;
      setMotionScore(motionPct);
      prevFrameRef.current = currLuma;

      // Detect covered / blocked / completely dark camera
      if (avgLuma < 12) {
        darkCountRef.current += 1;
        if (darkCountRef.current >= 2) {
          reportWarning(
            'camera_blocked',
            'Camera blocked or insufficient lighting detected',
            'critical',
            `Avg brightness: ${avgLuma.toFixed(1)}`
          );
          darkCountRef.current = 0;
        }
      } else {
        darkCountRef.current = 0;
      }

      // Detect sudden / excessive body or head movement
      if (motionPct >= 24) {
        reportWarning(
          'excessive_movement',
          'Excessive movement or leaving camera frame detected',
          'warning',
          `Motion delta: ${motionPct}%`
        );
      }
    }, 850);

    return () => clearInterval(interval);
  }, [biometricVerified, cameraActive, resultModal, reportWarning]);

  // Action monitoring: tab switching, window blur, copy/paste/right-click
  useEffect(() => {
    if (!biometricVerified || resultModal) return;

    const handleVisibility = () => {
      if (document.hidden) {
        reportWarning(
          'tab_switch',
          'Switched browser tab or minimized exam window',
          'critical'
        );
      }
    };

    const handleBlur = () => {
      // Avoid double firing if visibilitychange already fired milliseconds earlier
      const lastTab = lastCooldownRef.current.tab_switch || 0;
      if (Date.now() - lastTab > 1500) {
        reportWarning(
          'window_blur',
          'Lost exam window focus / switched to another app',
          'warning'
        );
      }
    };

    const handleRestrictedAction = (e, actionName) => {
      e.preventDefault();
      reportWarning(
        'restricted_action',
        `Restricted action attempted (${actionName})`,
        'warning'
      );
    };

    const onCopy = (e) => handleRestrictedAction(e, 'Copy');
    const onCut = (e) => handleRestrictedAction(e, 'Cut');
    const onPaste = (e) => handleRestrictedAction(e, 'Paste');
    const onContext = (e) => handleRestrictedAction(e, 'Right-Click');

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('copy', onCopy);
    document.addEventListener('cut', onCut);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContext);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('cut', onCut);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContext);
    };
  }, [biometricVerified, resultModal, reportWarning]);

  // Timer countdown
  useEffect(() => {
    if (!biometricVerified || timeLeft === null || timeLeft <= 0 || resultModal) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitAnswers();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [biometricVerified, timeLeft, resultModal]);

  const handleSelectOption = (questionId, optionId) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionId
    }));
  };

  const handleSubmitAnswers = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError('');

    const answersPayload = Object.keys(selectedAnswers).map((qid) => ({
      question_id: parseInt(qid, 10),
      selected_option_id: selectedAnswers[qid]
    }));

    try {
      const res = await api.post(`/quizzes/${quizId}/submit`, {
        answers: answersPayload,
        proctoring_summary: {
          camera_verified: true,
          warning_count: warningsRef.current.length,
          proctoring_logs: warningsRef.current
        }
      });
      stopCameraStream();
      setResultModal(res.data.attempt);
    } catch (err) {
      setSubmitError(err.response?.data?.error || 'Failed to submit quiz');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 mt-3">Preparing online examination...</p>
      </div>
    );
  }

  if (loadError || !quiz) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-3xl p-8 border border-slate-200 shadow-xs text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">Quiz Unavailable</h3>
        <p className="text-xs text-slate-500">{loadError || 'Unable to load this quiz.'}</p>
        <button
          type="button"
          onClick={() => navigate('/student/quizzes')}
          className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition"
        >
          Back to Quizzes
        </button>
      </div>
    );
  }

  if (!biometricVerified) {
    return (
      <div className="max-w-3xl mx-auto my-6 bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-500"></div>
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Biometric Proctoring Required
              </span>
              <h2 className="text-xl font-extrabold text-slate-900 mt-2">{quiz.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {quiz.subject_name} &bull; {quiz.duration_minutes} Mins &bull; {quiz.total_marks} Marks
              </p>
            </div>
            <div className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${cameraActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}>
              <Camera className="w-4 h-4" />
              {cameraActive ? 'Camera Open & Live' : 'Camera Required'}
            </div>
          </div>

          {cameraError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-6">
              <div className="aspect-video bg-slate-950 rounded-2xl overflow-hidden border-2 border-slate-200 relative flex items-center justify-center shadow-inner">
                {cameraActive ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-950/75 text-white text-[10px] font-bold flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      BIOMETRIC CAM READY
                    </div>
                  </>
                ) : (
                  <div className="text-center p-6 text-slate-400 space-y-2">
                    <VideoOff className="w-10 h-10 mx-auto text-slate-500" />
                    <p className="text-xs font-semibold text-slate-300">Webcam Preview Locked</p>
                    <p className="text-[11px] text-slate-400">
                      Click &ldquo;Open Biometric Camera&rdquo; to verify your face &amp; start the quiz.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-6 space-y-3 text-xs">
              <h4 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                Live Proctoring &amp; Action Rules
              </h4>
              <ul className="space-y-2 text-slate-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Your camera must remain open and uncovered throughout the entire exam.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Excessive movement, leaving the frame, or dark/blocked lens triggers a live warning.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Tab switching, window changes, copy/paste, and right-click actions are detected and reported to your teacher.</span>
                </li>
              </ul>

              <div className="pt-2 flex flex-col gap-2.5">
                {!cameraActive ? (
                  <button
                    type="button"
                    disabled={isCheckingCamera}
                    onClick={handleEnableCamera}
                    className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl font-bold text-xs shadow-md flex items-center justify-center gap-2 transition disabled:opacity-60"
                  >
                    <Camera className="w-4 h-4" />
                    {isCheckingCamera ? 'Opening Camera...' : 'Open Biometric Camera'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isCheckingCamera}
                    onClick={handleConfirmBiometricAndStart}
                    className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl font-bold text-xs shadow-md flex items-center justify-center gap-2 transition disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {isCheckingCamera ? 'Starting Proctored Test...' : 'Verify Biometrics & Start Test'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    navigate('/student/quizzes');
                  }}
                  className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel &amp; Return to Quizzes
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentQ = quiz.questions?.[currentIndex];
  const minutes = Math.floor((timeLeft || 0) / 60);
  const seconds = (timeLeft || 0) % 60;
  const isTimeCritical = (timeLeft || 0) < 180; // less than 3 mins

  return (
    <div className="max-w-6xl mx-auto py-4 space-y-5">
      {/* Main 2-Column Exam Workspace: Questions (left) + Large Biometric Camera & Live Warnings (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ================= LEFT COLUMN: Header, Warnings Strip (Mobile), Question Card ================= */}
        <div className="lg:col-span-8 space-y-5">
          {/* Exam Header (non-overlapping) */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                  {quiz.subject_name}
                </span>
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${warnings.length > 0
                    ? 'bg-rose-100 text-rose-700 border border-rose-200'
                    : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  }`}>
                  <ShieldAlert className="w-3 h-3" />
                  Warnings: {warnings.length}
                </span>
              </div>
              <h2 className="font-bold text-slate-800 text-base mt-1">{quiz.title}</h2>
            </div>

            {/* Live Timer */}
            <div
              className={`px-4 py-2.5 rounded-2xl border font-mono font-bold text-sm flex items-center gap-2 transition ${isTimeCritical
                  ? 'bg-rose-50 text-rose-700 border-rose-300 animate-pulse'
                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                }`}
            >
              <Clock className="w-4 h-4" />
              <span>
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </span>
            </div>
          </div>

          {submitError && (
            <div className="flex items-center gap-2 p-4 rounded-2xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Question Card */}
          {currentQ && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                  Question {currentIndex + 1} of {quiz.questions.length}
                </span>
                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
                  {currentQ.marks} Marks
                </span>
              </div>

              <h3 className="text-base sm:text-lg font-bold text-slate-800 leading-relaxed">
                {currentQ.question_text}
              </h3>

              {/* Options */}
              <div className="space-y-3">
                {currentQ.options?.map((opt, optIdx) => {
                  const isSelected = selectedAnswers[currentQ.id] === opt.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => handleSelectOption(currentQ.id, opt.id)}
                      className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-center gap-3.5 ${isSelected
                          ? 'border-indigo-600 bg-indigo-50/50 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-300'
                          }`}
                      >
                        {isSelected && <div className="w-2 h-2 rounded-full bg-white"></div>}
                      </div>
                      <span className="w-5 font-bold text-slate-400 text-xs font-mono">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      <span className="text-sm font-medium text-slate-800">{opt.option_text}</span>
                    </div>
                  );
                })}
              </div>

              {/* Navigation Controls */}
              <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((prev) => prev - 1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-40"
                >
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>

                {currentIndex < quiz.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((prev) => prev + 1)}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-xs flex items-center gap-1.5 transition"
                  >
                    Next Question <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSubmitAnswers}
                    className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl font-bold text-xs shadow-md shadow-emerald-500/20 flex items-center gap-1.5 transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isSubmitting ? 'Evaluating...' : 'Submit Examination'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Question Pager Dots */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-center gap-2">
            {quiz.questions?.map((q, idx) => {
              const isAnswered = selectedAnswers[q.id] !== undefined;
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIndex(idx)}
                  className={`w-9 h-9 rounded-xl font-bold text-xs transition ${isCurrent
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : isAnswered
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* ================= RIGHT COLUMN: LARGE Biometric Camera + Live Warnings Directly Below ================= */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          {/* Large Biometric Webcam Preview Card */}
          <div className="bg-slate-950 text-white rounded-3xl overflow-hidden border-2 border-slate-800 shadow-lg">
            <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-[11px]">
              <span className="font-extrabold text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                BIOMETRIC CAM LIVE
              </span>
              <span className="font-mono text-slate-300 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-sky-400" />
                Motion: {motionScore}%
              </span>
            </div>

            <div className="w-full aspect-video min-h-[210px] bg-slate-900 relative flex items-center justify-center">
              {cameraActive ? (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                  {/* Subtle face alignment guide */}
                  <div className="pointer-events-none absolute inset-4 rounded-2xl border border-dashed border-white/25"></div>
                  <div className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded-full bg-slate-950/75 text-[10px] font-bold text-slate-200 flex items-center gap-1.5">
                    <Eye className="w-3 h-3 text-emerald-400" /> Face &amp; Movement Monitored
                  </div>
                </>
              ) : (
                <div className="text-center p-5 space-y-2">
                  <VideoOff className="w-9 h-9 text-rose-400 mx-auto" />
                  <p className="text-xs font-bold text-rose-300">Camera Disconnected</p>
                  <button
                    type="button"
                    onClick={handleEnableCamera}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition"
                  >
                    Reopen Camera Now
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Clear Warnings & Proctoring Alert Section Directly Below Camera */}
          <div className={`rounded-3xl border-2 p-4 shadow-xs space-y-3 ${warnings.length > 0
              ? 'bg-rose-50 border-rose-300 text-rose-950'
              : 'bg-white border-slate-200 text-slate-800'
            }`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {warnings.length > 0 ? (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
                <h3 className="text-xs font-extrabold uppercase tracking-wider">
                  Live Proctoring Warnings ({warnings.length})
                </h3>
              </div>
              {activeWarningBanner && (
                <button
                  type="button"
                  onClick={() => setActiveWarningBanner(null)}
                  className="text-[10px] font-bold text-rose-700 hover:underline"
                >
                  Clear Alert
                </button>
              )}
            </div>

            {activeWarningBanner && (
              <div className="p-3 rounded-2xl bg-rose-600 text-white text-xs space-y-1 shadow-sm">
                <p className="font-extrabold">
                  Warning #{warnings.length}: {activeWarningBanner.label}
                </p>
                <p className="text-[11px] text-rose-100">
                  Detected and recorded to your teacher&apos;s evaluation sheet.
                </p>
              </div>
            )}

            {warnings.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                No violations detected. Keep your face clearly visible inside the camera frame and stay on this exam tab.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                {[...warnings].reverse().map((w, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-white border border-rose-200 text-[11px] flex items-start justify-between gap-2"
                  >
                    <div>
                      <span className="font-bold text-rose-700">
                        #{warnings.length - idx} {w.label}
                      </span>
                      {w.details && <span className="block text-[10px] text-slate-500">{w.details}</span>}
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">
                      {w.timestamp ? new Date(w.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Instant Result Modal */}
      <Modal
        isOpen={!!resultModal}
        onClose={() => navigate('/student/results')}
        title="Quiz Completed & Evaluated!"
        maxWidth="max-w-md"
      >
        {resultModal && (
          <div className="text-center space-y-4 py-2">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
              <Award className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-lg font-extrabold text-slate-800">
                You Scored {resultModal.score} / {resultModal.total_marks} Marks
              </h3>
              <p className="text-sm font-bold text-emerald-600 mt-1">
                {resultModal.percentage}% Overall Grade
              </p>
              {resultModal.feedback && (
                <p className="text-xs text-slate-500 mt-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                  {resultModal.feedback}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                onClick={() => navigate('/student/results')}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-md transition"
              >
                View Performance Analytics &rarr;
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default QuizAttemptPage;
