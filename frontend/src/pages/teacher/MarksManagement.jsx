import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import StudentAvatar from '../../components/common/StudentAvatar';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';
import {
  Award,
  CheckCircle2,
  FileSpreadsheet,
  FlaskConical,
  HelpCircle,
  Download,
  Save,
  AlertTriangle,
  Search,
  Filter,
  CheckSquare,
  Eye
} from 'lucide-react';

const MarksManagement = () => {
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [category, setCategory] = useState('assignment'); // 'assignment', 'experiment', 'quiz'

  const [availableItems, setAvailableItems] = useState([]);
  const [selectedItemId, setSelectedItemId] = useState('');

  const [itemDetails, setItemDetails] = useState(null);
  const [studentMarksList, setStudentMarksList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingStudentId, setSavingStudentId] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [viewingFile, setViewingFile] = useState(null);

  // 1. Fetch assigned classes
  useEffect(() => {
    const fetchAssigned = async () => {
      try {
        const res = await api.get('/teacher/assigned-classes');
        setAssignedClasses(res.data || []);
        if (res.data?.length > 0) {
          setSelectedClassId(res.data[0].class_id);
          setSelectedSubjectId(res.data[0].subject_id);
        }
      } catch (err) {
        console.error('Failed to load allocations', err);
      }
    };
    fetchAssigned();
  }, []);

  // 2. Fetch available items (assignments, experiments, quizzes) when category, class, or subject changes
  useEffect(() => {
    if (!selectedClassId || !selectedSubjectId) return;

    const fetchItems = async () => {
      try {
        let endpoint = '';
        if (category === 'quiz') {
          endpoint = `/quizzes?class_id=${selectedClassId}&subject_id=${selectedSubjectId}`;
        } else {
          endpoint = `/assignments?type=${category}&class_id=${selectedClassId}&subject_id=${selectedSubjectId}`;
        }
        const res = await api.get(endpoint);
        const data = res.data || [];
        setAvailableItems(data);
        if (data.length > 0) {
          setSelectedItemId(data[0].id);
        } else {
          setSelectedItemId('');
          setStudentMarksList([]);
          setItemDetails(null);
        }
      } catch (err) {
        console.error('Failed to load items', err);
      }
    };
    fetchItems();
  }, [category, selectedClassId, selectedSubjectId]);

  // 3. Fetch students and marks for selected item
  useEffect(() => {
    if (!selectedItemId) return;

    const fetchMarks = async () => {
      try {
        setLoading(true);
        setSuccessMessage('');
        setErrorMessage('');
        let endpoint = '';
        if (category === 'quiz') {
          endpoint = `/quizzes/${selectedItemId}/class-marks`;
        } else {
          endpoint = `/assignments/${selectedItemId}/class-marks`;
        }
        const res = await api.get(endpoint);
        if (category === 'quiz') {
          setItemDetails(res.data.quiz);
          setStudentMarksList(
            res.data.students.map((s) => ({
              ...s,
              editMarks: s.score !== null ? s.score : '',
              editFeedback: s.feedback || ''
            }))
          );
        } else {
          setItemDetails(res.data.assignment);
          setStudentMarksList(
            res.data.students.map((s) => ({
              ...s,
              editMarks: s.marks_obtained !== null ? s.marks_obtained : '',
              editFeedback: s.feedback || ''
            }))
          );
        }
      } catch (err) {
        console.error('Failed to load class marks', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMarks();
  }, [selectedItemId, category]);

  const handleMarksInputChange = (studentId, val) => {
    setStudentMarksList((prev) =>
      prev.map((s) => (s.student_id === studentId ? { ...s, editMarks: val } : s))
    );
  };

  const handleFeedbackInputChange = (studentId, val) => {
    setStudentMarksList((prev) =>
      prev.map((s) => (s.student_id === studentId ? { ...s, editFeedback: val } : s))
    );
  };

  const handleSaveIndividualMarks = async (student) => {
    const marksVal = student.editMarks;
    if (marksVal === '' || marksVal === null) {
      alert('Please enter a valid marks score.');
      return;
    }
    const num = parseFloat(marksVal);
    const max = itemDetails?.total_marks || itemDetails?.max_marks || 100;
    if (isNaN(num) || num < 0 || num > max) {
      alert(`Marks must be between 0 and ${max}.`);
      return;
    }

    setSavingStudentId(student.student_id);
    setSuccessMessage('');
    setErrorMessage('');

    try {
      if (category === 'quiz') {
        await api.post(`/quizzes/${selectedItemId}/manual-grade`, {
          student_id: student.student_id,
          score: num,
          feedback: student.editFeedback
        });
      } else {
        await api.post(`/assignments/${selectedItemId}/manual-grade`, {
          student_id: student.student_id,
          marks: num,
          feedback: student.editFeedback
        });
      }
      setSuccessMessage(`Marks saved successfully for ${student.student_name} (${num}/${max})!`);
      // Update local state to reflect saved status
      setStudentMarksList((prev) =>
        prev.map((s) =>
          s.student_id === student.student_id
            ? {
              ...s,
              marks_obtained: num,
              score: num,
              status: 'graded',
              has_attempted: true
            }
            : s
        )
      );
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Failed to save marks');
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleDownloadFile = (fileName) => {
    const token = localStorage.getItem('token');
    const url = `http://localhost:5000/api/assignments/files/download/${fileName}`;
    window.open(url + `?token=${token}`, '_blank');
  };

  const maxPoints = itemDetails?.max_marks || itemDetails?.total_marks || 25;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">
          Student Marks & Evaluation Register
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Select individual students to review uploaded PDF/DOC submissions, input or update marks manually, and provide student feedback.
        </p>
      </div>

      {/* Control Filters */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Evaluation Filters & Coursework Selection
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* Class Allocation */}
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
                  {a.year_code ? `[${a.year_code}] ` : ''}{a.class_name} — {a.subject_name}
                </option>
              ))}
            </select>
          </div>

          {/* Category Tabs */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Assessment Type</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setCategory('assignment')}
                className={`py-1.5 rounded-lg text-xs font-bold capitalize transition ${category === 'assignment'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Assignments
              </button>
              <button
                type="button"
                onClick={() => setCategory('experiment')}
                className={`py-1.5 rounded-lg text-xs font-bold capitalize transition ${category === 'experiment'
                  ? 'bg-white text-purple-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Labs
              </button>
              <button
                type="button"
                onClick={() => setCategory('quiz')}
                className={`py-1.5 rounded-lg text-xs font-bold capitalize transition ${category === 'quiz'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Quizzes
              </button>
            </div>
          </div>

          {/* Specific Item Selector */}
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">
              Select {category === 'quiz' ? 'Quiz' : category === 'experiment' ? 'Lab Experiment' : 'Assignment'}
            </label>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            >
              {availableItems.length === 0 ? (
                <option value="">No items found for this selection</option>
              ) : (
                availableItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} (Max {item.max_marks || item.total_marks} Marks)
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Status Notifications */}
      {successMessage && (
        <div className="flex items-center gap-2 p-4 rounded-2xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-2 p-4 rounded-2xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-semibold animate-in fade-in">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Marks Management Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              {itemDetails?.title || 'Evaluation Register'}
            </h3>
            <span className="text-xs text-slate-400">
              Maximum Points: <strong className="text-indigo-600 font-bold">{maxPoints} Marks</strong>
            </span>
          </div>

          <span className="text-xs text-slate-500 font-medium">
            Enrolled Students: <strong>{studentMarksList.length}</strong>
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs text-slate-500 mt-2">Loading students and marks...</p>
          </div>
        ) : studentMarksList.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            Please select an active coursework or quiz above to view students and record marks.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3.5 px-4">Roll Number</th>
                  <th className="py-3.5 px-4">Student Name</th>
                  <th className="py-3.5 px-4">Submission & Documents</th>
                  <th className="py-3.5 px-4">Marks (Max {maxPoints})</th>
                  <th className="py-3.5 px-4">Teacher Feedback</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentMarksList.map((student) => {
                  const isGraded = student.status === 'graded' || (category === 'quiz' && student.score !== null);
                  const isSaving = savingStudentId === student.student_id;

                  return (
                    <tr key={student.student_id} className="hover:bg-slate-50 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                        {student.roll_number}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <StudentAvatar
                            photoUrl={student.student_photo}
                            name={student.student_name}
                            rollNumber={student.roll_number}
                            subtitle={student.student_email}
                            size="md"
                          />
                          <div>
                            <span className="font-bold text-slate-800 text-sm block">
                              {student.student_name}
                            </span>
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold capitalize mt-0.5 ${isGraded
                                ? 'bg-purple-100 text-purple-700'
                                : student.status === 'submitted'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : student.status === 'late'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                            >
                              {student.status.replace('_', ' ')}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Uploaded Documents */}
                      <td className="py-3.5 px-4">
                        {category !== 'quiz' && student.files?.length > 0 ? (
                          <div className="space-y-1.5">
                            {student.files.map((f) => (
                              <div key={f.id} className="inline-flex items-center gap-1.5 bg-indigo-50/70 border border-indigo-100 rounded-lg px-2 py-1">
                                <button
                                  type="button"
                                  onClick={() => setViewingFile(f)}
                                  className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900 text-[11px] font-bold transition"
                                  title="View student document"
                                >
                                  <Eye className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-[120px]">{f.original_name}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadFile(f.file_name)}
                                  className="p-0.5 text-slate-500 hover:text-indigo-700 border-l border-indigo-200 pl-1.5 transition"
                                  title="Download student document"
                                >
                                  <Download className="w-3 h-3 shrink-0" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : category === 'quiz' ? (
                          <div className="space-y-1">
                            <span className="text-slate-600 font-medium text-[11px] block">
                              {student.has_attempted ? `Submitted Online (${student.percentage}%)` : 'Not Attempted'}
                            </span>
                            {student.has_attempted && (
                              <div className="flex flex-wrap items-center gap-1">
                                {student.camera_verified && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                    Cam Verified
                                  </span>
                                )}
                                {(student.warning_count || 0) > 0 ? (
                                  <span
                                    className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold"
                                    title={(student.proctoring_logs || []).map((l) => l.label).join(' | ')}
                                  >
                                    {student.warning_count} Warning{student.warning_count > 1 ? 's' : ''}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                    0 Warnings
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px] italic">No document uploaded</span>
                        )}
                      </td>

                      {/* Marks Input */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max={maxPoints}
                            value={student.editMarks}
                            onChange={(e) => handleMarksInputChange(student.student_id, e.target.value)}
                            placeholder="0.0"
                            className="w-20 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-center font-bold text-sm text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                          />
                          <span className="text-slate-400 font-medium text-xs">/ {maxPoints}</span>
                        </div>
                      </td>

                      {/* Feedback Input */}
                      <td className="py-3.5 px-4">
                        <input
                          type="text"
                          value={student.editFeedback}
                          onChange={(e) => handleFeedbackInputChange(student.student_id, e.target.value)}
                          placeholder="Feedback or comments..."
                          className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                        />
                      </td>

                      {/* Save Action */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSaveIndividualMarks(student)}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-xs transition flex items-center gap-1 ml-auto disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {isSaving ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DocumentViewerModal
        isOpen={!!viewingFile}
        onClose={() => setViewingFile(null)}
        file={viewingFile}
      />
    </div>
  );
};

export default MarksManagement;
