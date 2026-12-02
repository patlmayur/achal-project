import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import StatCard from '../../components/common/StatCard';
import {
  CalendarCheck,
  HelpCircle,
  FileCheck2,
  Users,
  CheckCircle,
  Clock,
  ArrowRight,
  BookOpen,
  Sparkles
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

const TeacherDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await api.get('/teacher/dashboard');
        setData(res.data);
      } catch (err) {
        console.error('Failed to load teacher dashboard', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
      </div>
    );
  }

  const profile = data?.teacher_profile || {};
  const todaySessions = data?.today_sessions || [];
  const pendingSubmissions = data?.pending_submissions || [];
  const classAttendance = data?.class_attendance_summary || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-purple-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-indigo-500/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-md uppercase tracking-wider">
            Faculty Teaching Workspace
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">
            Welcome, {profile.designation || 'Professor'}
          </h1>
          <p className="text-indigo-100 text-sm mt-1">
            {profile.department_name || 'Academic Faculty'} • {profile.cabin_office || 'Block A'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/teacher/attendance"
            className="px-4 py-2.5 bg-white text-indigo-700 rounded-xl font-semibold text-xs shadow-md hover:bg-indigo-50 transition flex items-center gap-2"
          >
            <CalendarCheck className="w-4 h-4" />
            Mark Today's Attendance
          </Link>
          <Link
            to="/teacher/grading"
            className="px-4 py-2.5 bg-indigo-900/50 hover:bg-indigo-900/80 border border-white/20 text-white rounded-xl font-semibold text-xs backdrop-blur-sm transition flex items-center gap-2"
          >
            <FileCheck2 className="w-4 h-4" />
            Student Submissions
          </Link>
          <Link
            to="/teacher/quizzes"
            className="px-4 py-2.5 bg-indigo-900/50 hover:bg-indigo-900/80 border border-white/20 text-white rounded-xl font-semibold text-xs backdrop-blur-sm transition flex items-center gap-2"
          >
            <HelpCircle className="w-4 h-4" />
            Create Quiz
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Assigned Students"
          value={data?.total_students || 0}
          subtitle="Across your classes"
          icon={Users}
          color="indigo"
        />
        <StatCard
          title="Pending Evaluations"
          value={data?.pending_evaluations_count || 0}
          subtitle="Submissions needing marks"
          icon={FileCheck2}
          color={data?.pending_evaluations_count > 0 ? 'amber' : 'emerald'}
          trend={{
            value: data?.pending_evaluations_count > 0 ? 'Action Needed' : 'All Clear',
            isPositive: data?.pending_evaluations_count === 0,
            label: 'Assignments & Labs'
          }}
        />
        <StatCard
          title="Average Quiz Score"
          value={`${data?.average_quiz_score || 0} pts`}
          subtitle="Performance across all quizzes"
          icon={HelpCircle}
          color="purple"
        />
        <StatCard
          title="Active Classes"
          value={data?.assigned_classes?.length || 0}
          subtitle="Subject allocations"
          icon={BookOpen}
          color="blue"
        />
      </div>

      {/* Today's Lectures & Pending Grading */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Schedule */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Today's Attendance Sessions</h3>
                <p className="text-xs text-slate-400">Lectures conducted today</p>
              </div>
              <Link
                to="/teacher/attendance"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
              >
                Mark New Session <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {todaySessions.length === 0 ? (
              <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-500 font-medium">No attendance sessions marked yet today.</p>
                <Link
                  to="/teacher/attendance"
                  className="mt-2 inline-block text-xs font-semibold text-indigo-600"
                >
                  Start Marking Attendance &rarr;
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {todaySessions.map((s) => (
                  <div key={s.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-indigo-600">
                        {s.class_name} • {s.session_type}
                      </span>
                      <h4 className="font-bold text-slate-800 text-sm">{s.subject_name}</h4>
                      <p className="text-xs text-slate-500">{s.topic || 'Regular session'}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-800">
                        {s.present_count} / {s.total_students}
                      </span>
                      <span className="block text-[10px] text-emerald-600 font-semibold">
                        {s.attendance_rate}% Present
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
            <span>Date: {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}</span>
          </div>
        </div>

        {/* Class-wise Attendance Performance */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Class Attendance Averages</h3>
              <p className="text-xs text-slate-400">Cumulative percentage by class</p>
            </div>
            <span className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <CalendarCheck className="w-4 h-4" />
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classAttendance} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="class_name" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(val) => [`${val}%`, 'Attendance Rate']}
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="attendance_rate" name="Attendance %" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;
