import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { BarChart3, Download, Printer, AlertTriangle, CheckCircle, Search } from 'lucide-react';

const Reports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const res = await api.get('/admin/reports/academic');
        setReports(res.data);
      } catch (err) {
        console.error('Failed to load academic report', err);
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">College Academic & Attendance Reports</h1>
          <p className="text-xs text-slate-500 mt-1">
            Institutional performance statistics across classes, lecture sessions, and compliance thresholds.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handlePrint}
            className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl font-semibold text-xs shadow-xs flex items-center gap-2 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Export PDF
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3.5 px-4">Class</th>
                  <th className="py-3.5 px-4">Department</th>
                  <th className="py-3.5 px-4">Total Students</th>
                  <th className="py-3.5 px-4">Conducted Lectures</th>
                  <th className="py-3.5 px-4">Avg Attendance %</th>
                  <th className="py-3.5 px-4">Threshold Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r) => {
                  const isHealthy = r.attendance_percentage >= 75;
                  return (
                    <tr key={r.class_id} className="hover:bg-slate-50 transition">
                      <td className="py-3.5 px-4 font-bold text-slate-800 text-sm">{r.class_name}</td>
                      <td className="py-3.5 px-4 text-slate-600">{r.department_name}</td>
                      <td className="py-3.5 px-4 font-medium text-slate-700">{r.student_count} Students</td>
                      <td className="py-3.5 px-4 text-slate-700">{r.total_sessions} Sessions</td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800 text-sm">
                            {r.attendance_percentage}%
                          </span>
                          <div className="w-20 bg-slate-100 rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${isHealthy ? 'bg-emerald-500' : 'bg-amber-500'}`}
                              style={{ width: `${Math.min(r.attendance_percentage, 100)}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold text-[10px] ${
                            isHealthy
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {isHealthy ? (
                            <>
                              <CheckCircle className="w-3 h-3 text-emerald-600" /> Compliant (&ge;75%)
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-3 h-3 text-amber-600" /> Low Attendance
                            </>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;
