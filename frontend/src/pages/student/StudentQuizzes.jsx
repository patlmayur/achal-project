import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import {
  HelpCircle,
  Clock,
  Calendar,
  CheckCircle2,
  Award,
  ArrowRight,
  AlertCircle
} from 'lucide-react';

const StudentQuizzes = () => {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchQuizzes = async () => {
      try {
        setLoading(true);
        const res = await api.get('/quizzes');
        setQuizzes(res.data || []);
      } catch (err) {
        console.error('Failed to load quizzes', err);
      } finally {
        setLoading(false);
      }
    };
    fetchQuizzes();
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
      </div>
    );
  }

  const upcomingQuizzes = quizzes.filter((q) => !q.has_attempted);
  const completedQuizzes = quizzes.filter((q) => q.has_attempted);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">Online Quizzes & Assessments</h1>
        <p className="text-xs text-slate-500 mt-1">
          Take timed multiple-choice evaluations, obtain instant objective scoring, and review answer explanations.
        </p>
      </div>

      {/* Available / Pending Quizzes */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-indigo-600" />
          Active Quizzes ({upcomingQuizzes.length})
        </h2>

        {upcomingQuizzes.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center border border-slate-200/80 shadow-xs">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
            <p className="text-xs text-slate-600 font-semibold">No pending quizzes available right now.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Check back later when faculty members schedule new exams.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {upcomingQuizzes.map((q) => (
              <div
                key={q.id}
                className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-md transition"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                      {q.subject_name}
                    </span>
                    <span className="text-xs font-bold text-indigo-600">{q.total_marks} Marks</span>
                  </div>

                  <h3 className="font-bold text-slate-800 text-sm leading-snug">{q.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {q.description || 'Comprehensive MCQ assessment.'}
                  </p>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Duration: <strong>{q.duration_minutes} Minutes</strong></span>
                    </p>
                    {q.start_time && (
                      <p className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Opens: <strong>{new Date(q.start_time).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong></span>
                      </p>
                    )}
                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Deadline: <strong>{new Date(q.deadline).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong></span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100">
                  {q.start_time && new Date(q.start_time) > new Date() ? (
                    <div className="w-full py-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed">
                      <Clock className="w-4 h-4 text-amber-600" />
                      Opens at {new Date(q.start_time).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  ) : q.deadline && new Date(q.deadline) < new Date() ? (
                    <div className="w-full py-2.5 bg-slate-100 text-slate-500 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed">
                      <AlertCircle className="w-4 h-4 text-rose-500" />
                      Deadline Passed — Submissions Closed
                    </div>
                  ) : (
                    <Link
                      to={`/student/quizzes/attempt/${q.id}`}
                      className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-bold text-xs shadow-md shadow-indigo-500/20 flex items-center justify-center gap-1.5 transition"
                    >
                      Start Quiz Attempt <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completed Attempts */}
      <div className="space-y-4 pt-4">
        <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Award className="w-4 h-4 text-purple-600" />
          Completed Quiz History ({completedQuizzes.length})
        </h2>

        {completedQuizzes.length === 0 ? (
          <div className="bg-white rounded-3xl p-6 text-center border border-slate-200/80 shadow-xs text-xs text-slate-400">
            No completed quiz attempts recorded yet.
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3.5 px-4">Quiz Title</th>
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">Your Score</th>
                  <th className="py-3.5 px-4">Percentage</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {completedQuizzes.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-800">{q.title}</td>
                    <td className="py-3.5 px-4 text-slate-600">{q.subject_name}</td>
                    <td className="py-3.5 px-4 font-bold text-indigo-600">
                      {q.my_score} / {q.total_marks} pts
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">
                        {Math.round((q.my_score / q.total_marks) * 100)}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        to="/student/results"
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                      >
                        View Full Results &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentQuizzes;
