import React, { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import StudentAvatar from '../common/StudentAvatar';
import DocumentViewerModal from '../common/DocumentViewerModal';
import {
  Save,
  FileText,
  Download,
  Eye,
  Search,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  FileSpreadsheet
} from 'lucide-react';

const STATUS_BADGE = {
  graded: 'bg-purple-100 text-purple-700',
  submitted: 'bg-emerald-100 text-emerald-700',
  late: 'bg-rose-100 text-rose-700',
  pending: 'bg-slate-100 text-slate-500'
};

const CourseworkEvaluationTable = ({ assignmentId, onSaved }) => {
  const [assignment, setAssignment] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showMarksToStudent, setShowMarksToStudent] = useState(true);
  const [showRemarkToStudent, setShowRemarkToStudent] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadFilter, setUploadFilter] = useState('all'); // 'all' | 'uploaded' | 'not_uploaded'
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [viewingFile, setViewingFile] = useState(null);

  const loadAssignmentEvaluation = async () => {
    if (!assignmentId) return;
    try {
      setLoading(true);
      setStatusMessage('');
      setErrorMessage('');
      const res = await api.get(`/assignments/${assignmentId}`);
      const data = res.data;
      setAssignment(data);
      setShowMarksToStudent(data.show_marks_to_student !== false);
      setShowRemarkToStudent(data.show_remark_to_student !== false);
      setRows(
        (data.all_students || []).map((s) => ({
          ...s,
          editMarks:
            s.marks_obtained !== null && s.marks_obtained !== undefined
              ? String(s.marks_obtained)
              : '',
          editFeedback: s.feedback || ''
        }))
      );
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Failed to load evaluation sheet');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssignmentEvaluation();
  }, [assignmentId]);

  const handleMarksChange = (studentId, val) => {
    setRows((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, editMarks: val } : r))
    );
  };

  const handleFeedbackChange = (studentId, val) => {
    setRows((prev) =>
      prev.map((r) => (r.student_id === studentId ? { ...r, editFeedback: val } : r))
    );
  };

  const handleBatchSave = async (e) => {
    e.preventDefault();
    if (!assignment) return;

    const maxMarks = assignment.max_marks || 25;
    for (const r of rows) {
      if (r.editMarks !== '' && r.editMarks !== null) {
        const num = parseFloat(r.editMarks);
        if (isNaN(num) || num < 0 || num > maxMarks) {
          setErrorMessage(
            `Invalid marks for ${r.student_name} (${r.roll_number}). Marks must be between 0 and ${maxMarks}.`
          );
          return;
        }
      }
    }

    try {
      setSaving(true);
      setStatusMessage('');
      setErrorMessage('');
      const res = await api.post(`/assignments/${assignment.id}/evaluate-batch`, {
        show_marks_to_student: showMarksToStudent,
        show_remark_to_student: showRemarkToStudent,
        grades: rows.map((r) => ({
          student_id: r.student_id,
          marks: r.editMarks,
          feedback: r.editFeedback
        }))
      });
      const updated = res.data;
      setAssignment(updated.assignment);
      setRows(
        (updated.students || []).map((s) => ({
          ...s,
          editMarks:
            s.marks_obtained !== null && s.marks_obtained !== undefined
              ? String(s.marks_obtained)
              : '',
          editFeedback: s.feedback || ''
        }))
      );
      setStatusMessage(`Evaluation saved for "${assignment.title}".`);
      if (onSaved) onSaved();
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Failed to save evaluation');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = (fileName) => {
    const token = localStorage.getItem('token');
    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const url = `${apiBase}/assignments/files/download/${encodeURIComponent(fileName)}?token=${encodeURIComponent(token || '')}`;
    window.open(url, '_blank');
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      const hasFile = r.files && r.files.length > 0;
      if (uploadFilter === 'uploaded' && !hasFile) return false;
      if (uploadFilter === 'not_uploaded' && hasFile) return false;
      if (q) {
        const hay = `${r.roll_number || ''} ${r.prn || ''} ${r.student_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, searchQuery, uploadFilter]);

  const uploadedCount = rows.filter((r) => r.files && r.files.length > 0).length;
  const gradedCount = rows.filter((r) => r.status === 'graded').length;

  if (!assignmentId) {
    return (
      <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs text-slate-400 text-xs">
        Select an assignment or practical experiment section to view its student submissions and evaluation table.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 mt-3">Loading evaluation sheet...</p>
      </div>
    );
  }

  const maxMarks = assignment?.max_marks || 25;

  return (
    <form
      onSubmit={handleBatchSave}
      className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
    >
      {/* Evaluation Section Title Header (matching VCET ERP style) */}
      <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                assignment?.type === 'experiment'
                  ? 'bg-purple-100 text-purple-700'
                  : 'bg-indigo-100 text-indigo-700'
              }`}
            >
              {assignment?.type === 'experiment' ? (
                <FlaskConical className="w-3 h-3" />
              ) : (
                <FileSpreadsheet className="w-3 h-3" />
              )}
              {assignment?.type === 'experiment' ? 'Experiment' : 'Assignment'}
            </span>
            <h2 className="text-base font-extrabold text-slate-800">
              {assignment?.title}&apos;s evaluation
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {assignment?.subject_name} ({assignment?.subject_code}) • {assignment?.class_name} • Max Marks:{' '}
            <strong className="text-indigo-700">{maxMarks}</strong> • Uploaded:{' '}
            <strong className="text-emerald-700">
              {uploadedCount} / {rows.length}
            </strong>{' '}
            • Graded: <strong className="text-purple-700">{gradedCount}</strong>
          </p>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex p-0.5 bg-white border border-slate-200 rounded-lg font-semibold">
            <button
              type="button"
              onClick={() => setUploadFilter('all')}
              className={`px-2.5 py-1 rounded-md transition ${
                uploadFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              All ({rows.length})
            </button>
            <button
              type="button"
              onClick={() => setUploadFilter('uploaded')}
              className={`px-2.5 py-1 rounded-md transition ${
                uploadFilter === 'uploaded'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Uploaded ({uploadedCount})
            </button>
            <button
              type="button"
              onClick={() => setUploadFilter('not_uploaded')}
              className={`px-2.5 py-1 rounded-md transition ${
                uploadFilter === 'not_uploaded'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Pending ({rows.length - uploadedCount})
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder="Search name or roll..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-indigo-500 w-44"
            />
          </div>
        </div>
      </div>

      {/* Feedback alerts */}
      {statusMessage && (
        <div className="mx-5 mt-4 flex items-center gap-2 p-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="mx-5 mt-4 flex items-center gap-2 p-3 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-semibold">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* ERP-Style Evaluation Table */}
      <div className="overflow-x-auto mt-2">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100/90 border-y border-slate-200 text-slate-600 font-bold uppercase text-[11px]">
              <th className="py-2.5 px-3 border-r border-slate-200 w-36">Roll / ERP / PRN</th>
              <th className="py-2.5 px-3 border-r border-slate-200 min-w-[210px]">
                Student Photo & Name
              </th>
              <th className="py-2.5 px-3 border-r border-slate-200 w-32">
                Marks (/{maxMarks})
              </th>
              <th className="py-2.5 px-3 border-r border-slate-200 min-w-[200px]">
                Submitted File
              </th>
              <th className="py-2.5 px-3 border-r border-slate-200 min-w-[180px]">Remark</th>
              <th className="py-2.5 px-3 border-r border-slate-200 w-36">Submitted At</th>
              <th className="py-2.5 px-3 w-24 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  No students match your current filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.student_id} className="hover:bg-blue-50/40 transition">
                  {/* Roll / PRN */}
                  <td className="py-2.5 px-3 border-r border-slate-200 font-mono text-slate-700 align-middle">
                    <div className="font-bold">{row.roll_number}</div>
                    {row.prn && <div className="text-[10px] text-slate-400">{row.prn}</div>}
                  </td>

                  {/* Student Photo + Name */}
                  <td className="py-2.5 px-3 border-r border-slate-200 align-middle">
                    <div className="flex items-center gap-2.5">
                      <StudentAvatar
                        photoUrl={row.student_photo}
                        name={row.student_name}
                        rollNumber={row.roll_number}
                        subtitle={row.student_email}
                        shape="square"
                        size="md"
                        className="w-9 h-11"
                      />
                      <div>
                        <span className="font-bold text-slate-800 block leading-snug">
                          {row.student_name}
                        </span>
                        {row.student_email && (
                          <span className="text-[10px] text-slate-400 block">
                            {row.student_email}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Inline Marks Input */}
                  <td className="py-2.5 px-3 border-r border-slate-200 align-middle">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max={maxMarks}
                        placeholder="0"
                        value={row.editMarks}
                        onChange={(e) => handleMarksChange(row.student_id, e.target.value)}
                        className="w-16 px-2 py-1 bg-white border border-slate-300 rounded text-right font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                      />
                      <span className="text-[11px] text-slate-400 font-medium">/ {maxMarks}</span>
                    </div>
                  </td>

                  {/* Submitted Document ONLY for this Assignment/Experiment */}
                  <td className="py-2.5 px-3 border-r border-slate-200 align-middle">
                    {row.files?.length > 0 ? (
                      <div className="space-y-1">
                        {row.files.map((f) => (
                          <div key={f.id} className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingFile(f)}
                              className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-900 hover:underline font-semibold text-left"
                              title={`View ${f.original_name}`}
                            >
                              <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              <span className="truncate max-w-[150px]">{f.original_name}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewingFile(f)}
                              className="p-1 text-slate-400 hover:text-indigo-700 rounded"
                              title="Preview Document"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownload(f.file_name)}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded"
                              title="Download Document"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-300 italic text-[11px]">Not submitted</span>
                    )}
                  </td>

                  {/* Inline Remark Input */}
                  <td className="py-2.5 px-3 border-r border-slate-200 align-middle">
                    <input
                      type="text"
                      placeholder="Add remark..."
                      value={row.editFeedback}
                      onChange={(e) => handleFeedbackChange(row.student_id, e.target.value)}
                      className="w-full px-2.5 py-1 bg-white border border-slate-200 rounded text-xs text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    />
                  </td>

                  {/* Submitted Date */}
                  <td className="py-2.5 px-3 border-r border-slate-200 text-slate-500 font-mono text-[11px] align-middle">
                    {row.submitted_at && (row.files?.length > 0 || row.status !== 'pending')
                      ? new Date(row.submitted_at).toLocaleString([], {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : '—'}
                  </td>

                  {/* Status */}
                  <td className="py-2.5 px-3 text-center align-middle">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                        STATUS_BADGE[row.status] || STATUS_BADGE.pending
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer matching VCET ERP checkboxes + Save */}
      <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-5">
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showMarksToStudent}
              onChange={(e) => setShowMarksToStudent(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Show To Student
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showRemarkToStudent}
              onChange={(e) => setShowRemarkToStudent(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Show Remark To Student
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-xs transition inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving Evaluation...' : 'Save Evaluation Marks'}
        </button>
      </div>

      <DocumentViewerModal
        isOpen={!!viewingFile}
        onClose={() => setViewingFile(null)}
        file={viewingFile}
      />
    </form>
  );
};

export default CourseworkEvaluationTable;
