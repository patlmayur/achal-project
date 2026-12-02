import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import {
  CalendarCheck,
  AlertTriangle,
  CheckCircle,
  Clock,
  BookOpen,
  History,
  TrendingUp,
  Percent
} from 'lucide-react';

const StudentAttendance = () => {
  const [attendanceData, setAttendanceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterSubject, setFilterSubject] = useState('all');

  useEffect(() => {
    const fetchAttendance = async () => {
      try {
        const res = await api.get('/attendance/student/my-attendance');
        setAttendanceData(res.data);
      } catch (err) {
        console.error('Failed to load student attendance', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAttendance();
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
      </div>
    );
  }

  const overall = attendanceData?.overall || {};
  const subjects = attendanceData?.subject_summary || [];
  const history = attendanceData?.history || [];

  const filteredHistory = filterSubject === 'all'
    ? history
    : history.filter((h) => h.subject_name === filterSubject);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">Attendance Tracker & Analytics</h1>
        <p className="text-xs text-slate-500 mt-1">
          Detailed metrics calculated by: <code>(Lectures Attended / Total Applicable Lectures) &times; 100</code>
        </p>
      </div>

      {/* Low Attendance Alert */}
      {overall.is_low && (
        <div className="p-5 rounded-3xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
          <div className="text-xs">
            <h4 className="font-bold text-sm text-amber-900">Minimum Attendance Criterion (75%) Not Met</h4>
            <p className="mt-0.5">
              Your overall attendance is currently <strong>{overall.percentage}%</strong>. Under college academic regulations, students with attendance below 75% are ineligible for final semester examinations without medical leave justification.
            </p>
          </div>
        </div>
      )}

      {/* Overall Attendance Summary Ribbon */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
            <svg className="w-24 h-24 transform -rotate-90">
              <circle
                cx="48"
                cy="48"
                r="40"
                stroke="#f1f5f9"
                strokeWidth="8"
                fill="transparent"
              />
              <circle
                cx="48"
                cy="48"
                r="40"
                stroke={overall.percentage >= 75 ? '#10b981' : '#f59e0b'}
                strokeWidth="8"
                fill="transparent"
                strokeDasharray={251.2}
                strokeDashoffset={251.2 - (251.2 * overall.percentage) / 100}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-out"
              />
            </svg>
            <div className="absolute text-center">
              <span className="text-xl font-black text-slate-800">{overall.percentage}%</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Cumulative Academic Record
            </span>
            <h2 className="text-xl font-bold text-slate-800 mt-0.5">Overall Attendance Standing</h2>
            <p className="text-xs text-slate-500 mt-1">
              {overall.present} attended • {overall.absent} absences • {overall.leave} approved leaves
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold">
          <div className="px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
            <span className="text-slate-400 block text-[10px] uppercase font-bold">Total Sessions</span>
            <span className="text-lg font-bold text-slate-800">{overall.total_lectures}</span>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-100 text-center">
            <span className="text-emerald-600 block text-[10px] uppercase font-bold">Attended</span>
            <span className="text-lg font-bold text-emerald-800">{overall.present}</span>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-100 text-center">
            <span className="text-amber-600 block text-[10px] uppercase font-bold">Absent</span>
            <span className="text-lg font-bold text-amber-800">{overall.absent}</span>
          </div>
        </div>
      </div>

      {/* Subject-wise Attendance Breakdown */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
        <h3 className="font-bold text-slate-800 text-sm mb-4">Subject-wise Attendance Progress</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {subjects.map((sub) => {
            const isGood = sub.percentage >= 75;
            return (
              <div
                key={sub.subject_id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold uppercase font-mono px-2 py-0.5 rounded bg-indigo-100 text-indigo-700">
                      {sub.subject_code}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        isGood ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {sub.percentage}%
                    </span>
                  </div>

                  <h4 className="font-bold text-slate-800 text-sm">{sub.subject_name}</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    {sub.present} Attended of {sub.total} Sessions ({sub.absent} Absent, {sub.leave} Leave)
                  </p>
                </div>

                {/* Progress bar */}
                <div className="mt-4 pt-3 border-t border-slate-200/60">
                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isGood ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(sub.percentage, 100)}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1.5 font-medium">
                    <span>Threshold: 75%</span>
                    <span className={isGood ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                      {isGood ? 'Eligible' : 'Attendance Deficit'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Attendance History Audit Log */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" />
            <h3 className="font-bold text-slate-800 text-sm">Attendance History & Lecture Register</h3>
          </div>

          {/* Filter */}
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:ring-1 focus:ring-indigo-500"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.subject_id} value={s.subject_name}>
                {s.subject_name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Session Type & Topic</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition">
                  <td className="py-3 px-4 font-mono font-bold text-slate-700">{item.lecture_date}</td>
                  <td className="py-3 px-4 font-bold text-slate-800">{item.subject_name}</td>
                  <td className="py-3 px-4 text-slate-600">
                    <span className="font-semibold text-indigo-600">{item.session_type}: </span>
                    {item.topic || 'Regular curriculum'}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full font-bold text-[10px] capitalize ${
                        item.status === 'present'
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.status === 'absent'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-400">{item.remarks || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default StudentAttendance;
