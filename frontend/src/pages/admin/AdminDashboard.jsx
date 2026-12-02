import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import StatCard from '../../components/common/StatCard';
import {
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  HelpCircle,
  FileSpreadsheet,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  Building
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';

const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#3b82f6', '#10b981'];

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/admin/stats');
        setStats(res.data);
      } catch (err) {
        console.error('Failed to load admin stats', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const deptData = stats?.department_stats || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-purple-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-indigo-500/10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="px-3 py-1 bg-white/20 rounded-full text-xs font-semibold backdrop-blur-md uppercase tracking-wider">
            College Administration Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">Campus Overview & Metrics</h1>
          <p className="text-indigo-100 text-sm mt-1 max-w-xl">
            Real-time monitoring of college attendance, academic performance, departments, and active online examinations.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/admin/users"
            className="px-4 py-2.5 bg-white text-indigo-700 rounded-xl font-semibold text-xs shadow-md hover:bg-indigo-50 transition flex items-center gap-2"
          >
            <Users className="w-4 h-4" />
            Manage Users
          </Link>
          <Link
            to="/admin/academic"
            className="px-4 py-2.5 bg-indigo-900/50 hover:bg-indigo-900/80 border border-white/20 text-white rounded-xl font-semibold text-xs backdrop-blur-sm transition flex items-center gap-2"
          >
            <BookOpen className="w-4 h-4" />
            Academic Setup
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Students"
          value={stats?.total_students || 0}
          subtitle="Enrolled across all classes"
          icon={GraduationCap}
          color="indigo"
          trend={{ value: 'Active', isPositive: true, label: 'AY 2025-2026' }}
        />
        <StatCard
          title="Faculty Members"
          value={stats?.total_teachers || 0}
          subtitle="Teaching & Lab Instructors"
          icon={Users}
          color="purple"
        />
        <StatCard
          title="Overall Attendance"
          value={`${stats?.avg_attendance || 0}%`}
          subtitle="College-wide average"
          icon={CalendarCheck}
          color={stats?.avg_attendance >= 75 ? 'emerald' : 'amber'}
          trend={{
            value: stats?.avg_attendance >= 75 ? 'Healthy' : 'Below Target',
            isPositive: stats?.avg_attendance >= 75,
            label: 'Benchmark 75%'
          }}
        />
        <StatCard
          title="Academic Units"
          value={`${stats?.total_departments || 0} Depts`}
          subtitle={`${stats?.total_classes || 0} Classes • ${stats?.total_subjects || 0} Subjects`}
          icon={Building}
          color="blue"
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Department Distribution Bar Chart */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Students by Department</h3>
              <p className="text-xs text-slate-400">Total enrolled students per engineering wing</p>
            </div>
            <span className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="students_count" name="Enrolled Students" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Academic Modules Summary */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Academic Modules Status</h3>
                <p className="text-xs text-slate-400">Current online evaluations and course assets</p>
              </div>
              <span className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">Online Quizzes</h4>
                    <p className="text-xs text-slate-500">Scheduled and completed MCQ exams</p>
                  </div>
                </div>
                <span className="text-xl font-extrabold text-indigo-600">{stats?.total_quizzes || 0}</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center font-bold">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">Assignments & Experiments</h4>
                    <p className="text-xs text-slate-500">Coursework with 20 MB submissions</p>
                  </div>
                </div>
                <span className="text-xl font-extrabold text-purple-600">{stats?.total_assignments || 0}</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800">Security Audit Trail</h4>
                    <p className="text-xs text-slate-500">Logged actions and sensitive updates</p>
                  </div>
                </div>
                <Link
                  to="/admin/audit-logs"
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                >
                  View Logs <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-400 flex items-center justify-between">
            <span>System State: All microservices operational</span>
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
