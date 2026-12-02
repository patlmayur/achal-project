import React, { useState, useEffect } from 'react';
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
  HelpCircle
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

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        setLoading(true);
        setLoadError('');
        const [qRes, startRes] = await Promise.all([
          api.get(`/quizzes/${quizId}`),
          api.post(`/quizzes/${quizId}/start`)
        ]);
        setQuiz(qRes.data);
        const rem = startRes.data?.remaining_seconds;
        setTimeLeft(
          typeof rem === 'number' ? rem : qRes.data.duration_minutes * 60
        );
      } catch (err) {
        setLoadError(err.response?.data?.error || 'Failed to load quiz');
      } finally {
        setLoading(false);
      }
    };
    fetchQuiz();
  }, [quizId]);

  // Timer countdown
  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || resultModal) return;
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
  }, [timeLeft, resultModal]);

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
      question_id: parseInt(qid),
      selected_option_id: selectedAnswers[qid]
    }));

    try {
      const res = await api.post(`/quizzes/${quizId}/submit`, {
        answers: answersPayload
      });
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

  const currentQ = quiz.questions?.[currentIndex];
  const minutes = Math.floor((timeLeft || 0) / 60);
  const seconds = (timeLeft || 0) % 60;
  const isTimeCritical = (timeLeft || 0) < 180; // less than 3 mins

  return (
    <div className="space-y-6 max-w-4xl mx-auto py-4">
      {/* Top Banner with Timer */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between sticky top-20 z-20">
        <div>
          <span className="text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
            {quiz.subject_name}
          </span>
          <h2 className="font-bold text-slate-800 text-sm mt-1">{quiz.title}</h2>
        </div>

        {/* Live Timer */}
        <div
          className={`px-4 py-2 rounded-2xl border font-mono font-bold text-sm flex items-center gap-2 transition ${
            isTimeCritical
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
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-center gap-3.5 ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/50 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      isSelected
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
              className={`w-9 h-9 rounded-xl font-bold text-xs transition ${
                isCurrent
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
