import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import {
  Award,
  BarChart3,
  TrendingUp,
  BookOpen,
  CheckCircle2,
  Calendar,
  FileSpreadsheet
} from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

const ResultsAnalytics = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const res = await api.get('/student/analytics');
        setAnalytics(res.data);
      } catch (err) {
        console.error('Failed to load student analytics', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
      </div>
    );
  }

  const quizScores = analytics?.quiz_scores || [];
  const subjectAverages = analytics?.subject_averages || [];
  const subsSummary = analytics?.submissions_summary || {};

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">Academic Results & Performance Graphs</h1>
        <p className="text-xs text-slate-500 mt-1">
          Visual progression analysis across completed MCQ exams, subject mastery percentages, and coursework evaluations.
        </p>
      </div>

      {/* KPI Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Exams Completed</span>
            <h3 className="text-2xl font-black text-slate-800 mt-0.5">{quizScores.length}</h3>
            <p className="text-xs text-slate-500 mt-0.5">MCQ Online Assessments</p>
          </div>
          <div className="p-3 rounded-2xl bg-indigo-50 text-indigo-600">
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Coursework Submitted</span>
            <h3 className="text-2xl font-black text-slate-800 mt-0.5">{subsSummary.total_submitted || 0}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{subsSummary.graded || 0} Graded by Faculty</p>
          </div>
          <div className="p-3 rounded-2xl bg-purple-50 text-purple-600">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Top Performance</span>
            <h3 className="text-2xl font-black text-emerald-600 mt-0.5">
              {quizScores.length > 0 ? `${Math.max(...quizScores.map((q) => q.percentage))}%` : 'N/A'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Highest quiz mark</p>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Visual Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart: Quiz Scores */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Individual Quiz Scores</h3>
              <p className="text-xs text-slate-400">Obtained vs total maximum marks</p>
            </div>
            <span className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <BarChart3 className="w-4 h-4" />
            </span>
          </div>

          {quizScores.length === 0 ? (
            <p className="text-center py-16 text-slate-400 text-xs">No quiz score records available yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quizScores} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="quiz_name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="score" name="Your Score" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="max" name="Max Marks" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Line Chart: Progression Over Time */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Academic Progression (Percentage)</h3>
              <p className="text-xs text-slate-400">Evaluation trajectory across semester assessments</p>
            </div>
            <span className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>

          {quizScores.length === 0 ? (
            <p className="text-center py-16 text-slate-400 text-xs">No progression trajectory available.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={quizScores} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="quiz_name" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val) => [`${val}%`, 'Score Percentage']}
                    contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="percentage"
                    name="Score %"
                    stroke="#8b5cf6"
                    strokeWidth={3}
                    dot={{ r: 5, fill: '#8b5cf6' }}
                    activeDot={{ r: 7 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Subject-Wise Mastery Table */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
        <h3 className="font-bold text-slate-800 text-sm mb-4">Subject-wise Average Marks</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {subjectAverages.map((s, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
              <span className="text-[10px] font-bold uppercase text-indigo-600 font-mono">Subject Performance</span>
              <h4 className="font-bold text-slate-800 text-sm mt-0.5">{s.subject}</h4>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xl font-black text-indigo-700">{s.average_percentage}%</span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                  {s.average_percentage >= 80 ? 'Distinction' : s.average_percentage >= 60 ? 'First Class' : 'Pass'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ResultsAnalytics;
