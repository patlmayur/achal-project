import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import Modal from '../../components/common/Modal';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  Users,
  Search,
  History,
  AlertTriangle,
  Sparkles,
  Edit2
} from 'lucide-react';

const AttendanceMarking = () => {
  const [activeTab, setActiveTab] = useState('mark'); // 'mark' or 'history'
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [lectureDate, setLectureDate] = useState(new Date().toISOString().split('T')[0]);
  const [sessionType, setSessionType] = useState('Theory');
  const [topic, setTopic] = useState('');

  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({}); // { [student_id]: { status: 'present'|'absent'|'leave', remarks: '' } }
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  // History state
  const [pastSessions, setPastSessions] = useState([]);
  const [selectedSessionRecords, setSelectedSessionRecords] = useState(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  // Load teacher assigned classes
  useEffect(() => {
    const fetchAssigned = async () => {
      try {
        const res = await api.get('/teacher/assigned-classes');
        setAssignedClasses(res.data || []);
        if (res.data.length > 0) {
          setSelectedClassId(res.data[0].class_id);
          setSelectedSubjectId(res.data[0].subject_id);
        }
      } catch (err) {
        console.error('Failed to load assigned classes', err);
      }
    };
    fetchAssigned();
  }, []);

  // When class changes, fetch students
  useEffect(() => {
    if (!selectedClassId) return;
    const fetchStudents = async () => {
      try {
        setLoadingStudents(true);
        setSaveSuccess('');
        setSaveError('');
        const res = await api.get(`/attendance/class/${selectedClassId}/students`);
        setStudents(res.data || []);
        // Initialize records: default all to 'present'
        const initial = {};
        res.data.forEach((s) => {
          initial[s.student_id] = { status: 'present', remarks: '' };
        });
        setRecords(initial);
      } catch (err) {
        console.error('Failed to load students for class', err);
      } finally {
        setLoadingStudents(false);
      }
    };
    fetchStudents();
  }, [selectedClassId]);

  // Load history sessions
  const fetchHistory = async () => {
    try {
      const res = await api.get('/attendance/sessions');
      setPastSessions(res.data || []);
    } catch (err) {
      console.error('Failed to load sessions', err);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [activeTab]);

  const handleStatusChange = (studentId, status) => {
    setRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status
      }
    }));
  };

  const handleRemarkChange = (studentId, remarks) => {
    setRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        remarks
      }
    }));
  };

  const markAll = (status) => {
    setRecords((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((id) => {
        updated[id].status = status;
      });
      return updated;
    });
  };

  const handleSubmitAttendance = async (e) => {
    e.preventDefault();
    if (students.length === 0) {
      setSaveError('No students found to mark attendance.');
      return;
    }
    setSaveSuccess('');
    setSaveError('');
    setIsSubmitting(true);

    const payload = {
      class_id: selectedClassId,
      subject_id: selectedSubjectId,
      lecture_date: lectureDate,
      session_type: sessionType,
      topic: topic || 'Regular Lecture',
      records: Object.keys(records).map((sid) => ({
        student_id: parseInt(sid),
        status: records[sid].status,
        remarks: records[sid].remarks
      }))
    };

    try {
      await api.post('/attendance/sessions', payload);
      setSaveSuccess(`Attendance recorded successfully for ${students.length} students.`);
    } catch (err) {
      setSaveError(err.response?.data?.error || 'Failed to submit attendance.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // View session records in history
  const handleViewSession = async (session) => {
    try {
      const res = await api.get(`/attendance/sessions/${session.id}/records`);
      setSelectedSessionRecords(res.data);
      setIsHistoryModalOpen(true);
    } catch (err) {
      alert('Failed to load session details');
    }
  };

  const handleUpdateRecordStatus = async (recordId, newStatus) => {
    try {
      await api.patch(`/attendance/records/${recordId}`, { status: newStatus });
      // Update local modal records
      setSelectedSessionRecords((prev) => ({
        ...prev,
        records: prev.records.map((r) => (r.id === recordId ? { ...r, status: newStatus } : r))
      }));
    } catch (err) {
      alert('Failed to update record');
    }
  };

  // Calculate live stats
  const presentCount = Object.values(records).filter((r) => r.status === 'present').length;
  const absentCount = Object.values(records).filter((r) => r.status === 'absent').length;
  const leaveCount = Object.values(records).filter((r) => r.status === 'leave').length;
  const totalMarked = Object.keys(records).length;
  const livePct = totalMarked > 0 ? ((presentCount / totalMarked) * 100).toFixed(1) : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">Attendance Register & Audit</h1>
          <p className="text-xs text-slate-500 mt-1">
            Conduct lecture sessions, mark present/absent/leave records, and trigger low attendance notifications.
          </p>
        </div>
        <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setActiveTab('mark')}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'mark'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mark Session
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-3.5 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Session History
          </button>
        </div>
      </div>

      {activeTab === 'mark' ? (
        <form onSubmit={handleSubmitAttendance} className="space-y-6">
          {/* Controls Bar */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              1. Session Parameters
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Class & Allocation</label>
                <select
                  value={selectedClassId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setSelectedClassId(cid);
                    const matching = assignedClasses.find((a) => String(a.class_id) === String(cid));
                    if (matching) setSelectedSubjectId(matching.subject_id);
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
                >
                  {assignedClasses.map((a) => (
                    <option key={a.id} value={a.class_id}>
                      {a.class_name} ({a.subject_name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Lecture Date</label>
                <input
                  type="date"
                  required
                  value={lectureDate}
                  onChange={(e) => setLectureDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Session Type</label>
                <select
                  value={sessionType}
                  onChange={(e) => setSessionType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Theory">Theory Lecture</option>
                  <option value="Practical">Practical Lab</option>
                  <option value="Tutorial">Tutorial Session</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Lecture Topic / Syllabus Unit</label>
                <input
                  type="text"
                  placeholder="e.g. Unit 3: Normalization & BCNF"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Live Metrics Ribbon */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500 font-medium">Quick Bulk Mark:</span>
                <button
                  type="button"
                  onClick={() => markAll('present')}
                  className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold hover:bg-emerald-100 transition"
                >
                  All Present
                </button>
                <button
                  type="button"
                  onClick={() => markAll('absent')}
                  className="px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold hover:bg-rose-100 transition"
                >
                  All Absent
                </button>
              </div>

              <div className="flex items-center gap-4 text-xs font-bold">
                <span className="text-emerald-600">Present: {presentCount}</span>
                <span className="text-rose-600">Absent: {absentCount}</span>
                <span className="text-amber-600">Leave: {leaveCount}</span>
                <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-100">
                  Rate: {livePct}%
                </span>
              </div>
            </div>
          </div>

          {/* Feedback messages */}
          {saveSuccess && (
            <div className="flex items-center gap-2 p-4 rounded-2xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold animate-in fade-in">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{saveSuccess}</span>
            </div>
          )}

          {saveError && (
            <div className="flex items-center gap-2 p-4 rounded-2xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-semibold animate-in fade-in">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Student Roster Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800">
                2. Enrolled Student Roster ({students.length} Students)
              </h2>
              <span className="text-xs text-slate-400">Mark individual statuses below</span>
            </div>

            {loadingStudents ? (
              <div className="p-12 text-center">
                <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              </div>
            ) : students.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm">
                No students enrolled in this class yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="py-3 px-4">Roll Number</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4 text-center">Attendance Status</th>
                      <th className="py-3 px-4">Optional Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students.map((s) => {
                      const curStatus = records[s.student_id]?.status || 'present';
                      return (
                        <tr key={s.student_id} className="hover:bg-slate-50 transition">
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                            {s.roll_number}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-800 text-sm block">{s.full_name}</span>
                            <span className="text-[11px] text-slate-400">{s.email}</span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
                              <button
                                type="button"
                                onClick={() => handleStatusChange(s.student_id, 'present')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                                  curStatus === 'present'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Present
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(s.student_id, 'absent')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                                  curStatus === 'absent'
                                    ? 'bg-rose-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Absent
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(s.student_id, 'leave')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                                  curStatus === 'leave'
                                    ? 'bg-amber-500 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                Leave
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <input
                              type="text"
                              placeholder="e.g. Late by 10 mins"
                              value={records[s.student_id]?.remarks || ''}
                              onChange={(e) => handleRemarkChange(s.student_id, e.target.value)}
                              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Bottom Submit Action */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Audited & saved to official college attendance registry.
              </span>
              <button
                type="submit"
                disabled={isSubmitting || students.length === 0}
                className="px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-bold text-xs shadow-md shadow-indigo-500/20 flex items-center gap-2 transition disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {isSubmitting ? 'Saving Register...' : 'Save & Submit Attendance'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        /* Session History View */
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">Conducted Attendance Sessions</h2>
            <span className="text-xs text-slate-400">Audit trail of past registers</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">Class</th>
                  <th className="py-3.5 px-4">Session Type & Topic</th>
                  <th className="py-3.5 px-4">Attendance Rate</th>
                  <th className="py-3.5 px-4 text-right">Records</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pastSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                      {s.lecture_date}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800">{s.subject_name}</td>
                    <td className="py-3.5 px-4 text-slate-600">{s.class_name}</td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-indigo-600">{s.session_type}: </span>
                      <span className="text-slate-600">{s.topic || 'Regular lecture'}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-800">{s.present_count}/{s.total_students}</span>
                      <span className="text-[11px] text-emerald-600 font-semibold ml-2">
                        ({s.attendance_rate}%)
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleViewSession(s)}
                        className="px-3 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 rounded-lg font-semibold text-xs transition flex items-center gap-1 ml-auto"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Inspect / Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit & Edit Session Records Modal */}
      <Modal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        title={`Audit Session: ${selectedSessionRecords?.session?.subject_name} (${selectedSessionRecords?.session?.lecture_date})`}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Corrections are logged with user audit trails. Click status pills below to adjust status.
          </p>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-2xl">
            {selectedSessionRecords?.records?.map((r) => (
              <div key={r.id} className="p-3 flex items-center justify-between text-xs hover:bg-slate-50">
                <div>
                  <span className="font-mono font-bold text-slate-700 mr-2">{r.roll_number}</span>
                  <span className="font-bold text-slate-800">{r.student_name}</span>
                  {r.remarks && <p className="text-[11px] text-slate-400 mt-0.5">{r.remarks}</p>}
                </div>
                <div className="flex items-center gap-1.5">
                  {['present', 'absent', 'leave'].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleUpdateRecordStatus(r.id, st)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold capitalize transition ${
                        r.status === st
                          ? st === 'present'
                            ? 'bg-emerald-600 text-white'
                            : st === 'absent'
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-500 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-3">
            <button
              onClick={() => setIsHistoryModalOpen(false)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold"
            >
              Done Reviewing
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AttendanceMarking;
