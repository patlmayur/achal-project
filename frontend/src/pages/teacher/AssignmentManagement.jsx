import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../api/axios';
import Modal from '../../components/common/Modal';
import FileUploader from '../../components/common/FileUploader';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';
import CourseworkEvaluationTable from '../../components/teacher/CourseworkEvaluationTable';
import {
  FileSpreadsheet,
  FlaskConical,
  Plus,
  Download,
  Clock,
  AlertTriangle,
  Eye,
  FileText,
  Pencil,
  Trash2
} from 'lucide-react';

const AssignmentManagement = () => {
  const location = useLocation();
  const [workType, setWorkType] = useState(
    location.pathname.includes('/experiments') ? 'experiment' : 'assignment'
  ); // 'assignment' or 'experiment'
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [filterClassId, setFilterClassId] = useState('');
  const [viewingFile, setViewingFile] = useState(null);

  useEffect(() => {
    setWorkType(location.pathname.includes('/experiments') ? 'experiment' : 'assignment');
  }, [location.pathname]);

  // Create Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [maxMarks, setMaxMarks] = useState(25);
  const [submissionStart, setSubmissionStart] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Coursework Modal
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [editMaxMarks, setEditMaxMarks] = useState(25);
  const [editSubmissionStart, setEditSubmissionStart] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [isEditSaving, setIsEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const toLocalDateTimeInput = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // Submissions Evaluation Modal
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [isSubmissionsOpen, setIsSubmissionsOpen] = useState(false);

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      const [aRes, cRes] = await Promise.all([
        api.get(`/assignments?type=${workType}`),
        api.get('/teacher/assigned-classes')
      ]);
      setAssignments(aRes.data || []);
      const allocs = cRes.data || [];
      setAssignedClasses(allocs);
      if (allocs.length > 0) {
        setFilterClassId((prev) => {
          const valid = prev && allocs.some((a) => String(a.class_id) === String(prev));
          const activeClassId = valid ? prev : String(allocs[0].class_id);
          const matchingAlloc =
            allocs.find((a) => String(a.class_id) === String(activeClassId)) || allocs[0];
          setSelectedClassId(matchingAlloc.class_id);
          setSelectedSubjectId(matchingAlloc.subject_id);
          return activeClassId;
        });
      }
    } catch (err) {
      console.error('Failed to load assignments', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, [workType]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!title || !selectedClassId || !selectedSubjectId || !dueDate) {
      setFormError('Please fill in title, class, subject, and deadline date & time.');
      return;
    }

    if (submissionStart && new Date(submissionStart) >= new Date(dueDate)) {
      setFormError('Submission Start Date & Time must be earlier than the Deadline Date & Time.');
      return;
    }

    setIsSubmitting(true);
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('instructions', instructions);
    formData.append('type', workType);
    formData.append('class_id', selectedClassId);
    formData.append('subject_id', selectedSubjectId);
    formData.append('max_marks', maxMarks);
    if (submissionStart) {
      formData.append('submission_start', new Date(submissionStart).toISOString());
    }
    formData.append('due_date', new Date(dueDate).toISOString());

    uploadedFiles.forEach((file) => {
      formData.append('files', file);
    });

    try {
      await api.post('/assignments', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setIsCreateOpen(false);
      fetchAssignments();
      // Reset
      setTitle('');
      setDescription('');
      setInstructions('');
      setSubmissionStart('');
      setDueDate('');
      setUploadedFiles([]);
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to create coursework');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditModal = (assignment) => {
    setEditingAssignment(assignment);
    setEditTitle(assignment.title || '');
    setEditDescription(assignment.description || '');
    setEditInstructions(assignment.instructions || '');
    setEditMaxMarks(assignment.max_marks || 25);
    setEditSubmissionStart(toLocalDateTimeInput(assignment.submission_start));
    setEditDueDate(toLocalDateTimeInput(assignment.due_date));
    setEditError('');
    setIsEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setEditError('');
    if (!editTitle || !editMaxMarks || !editDueDate) {
      setEditError('Title, Maximum Marks, and Deadline are required.');
      return;
    }
    if (editSubmissionStart && new Date(editSubmissionStart) >= new Date(editDueDate)) {
      setEditError('Submission Start Date & Time must be earlier than Deadline Date & Time.');
      return;
    }

    try {
      setIsEditSaving(true);
      await api.put(`/assignments/${editingAssignment.id}`, {
        title: editTitle,
        description: editDescription,
        instructions: editInstructions,
        max_marks: parseInt(editMaxMarks),
        submission_start: editSubmissionStart ? new Date(editSubmissionStart).toISOString() : '',
        due_date: editDueDate ? new Date(editDueDate).toISOString() : undefined
      });
      setIsEditOpen(false);
      fetchAssignments();
    } catch (err) {
      setEditError(err.response?.data?.error || 'Failed to update coursework marks');
    } finally {
      setIsEditSaving(false);
    }
  };

  const handleDeleteAssignment = async (assignmentId) => {
    if (!window.confirm('Are you sure you want to delete this posted coursework, its materials, and all student submissions?')) {
      return;
    }
    try {
      await api.delete(`/assignments/${assignmentId}`);
      if (isEditOpen) setIsEditOpen(false);
      fetchAssignments();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete coursework');
    }
  };

  const handleDeleteMaterial = async (attId, attName) => {
    if (!window.confirm(`Delete posted material "${attName}"?`)) {
      return;
    }
    try {
      await api.delete(`/assignments/attachments/${attId}`);
      fetchAssignments();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete posted material');
    }
  };

  const handleOpenSubmissions = (assignment) => {
    setSelectedAssignment(assignment);
    setIsSubmissionsOpen(true);
  };

  const handleDownload = (fileName) => {
    const token = localStorage.getItem('token');
    const url = `http://localhost:5000/api/assignments/files/download/${fileName}`;
    window.open(url + `?token=${token}`, '_blank');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header with Type Selector */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">
            {workType === 'assignment' ? 'Course Assignments' : 'Practical Lab Experiments'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Publish instructions, attach 20 MB documents, and evaluate student submissions with marks and feedback.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Toggle Type */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setWorkType('assignment')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${workType === 'assignment'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Assignments
            </button>
            <button
              onClick={() => setWorkType('experiment')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${workType === 'experiment'
                ? 'bg-white text-purple-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Practical Experiments
            </button>
          </div>

          <button
            onClick={() => {
              if (filterClassId) {
                const match = assignedClasses.find(
                  (a) => String(a.class_id) === String(filterClassId)
                );
                if (match) {
                  setSelectedClassId(match.class_id);
                  setSelectedSubjectId(match.subject_id);
                }
              }
              setIsCreateOpen(true);
            }}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-semibold text-xs shadow-md shadow-indigo-500/20 flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            New {workType === 'assignment' ? 'Assignment' : 'Lab Experiment'}
          </button>
        </div>
      </div>

      {/* Class Year (FY / SY / TY / BE) & Division Filter Bar */}
      {(() => {
        const YEAR_ORDER = { FY: 1, SY: 2, TY: 3, BE: 4 };
        const classMap = new Map();
        assignedClasses.forEach((c) => {
          if (c.class_id && !classMap.has(String(c.class_id))) {
            classMap.set(String(c.class_id), {
              class_id: c.class_id,
              class_name: c.class_name,
              year_code: c.year_code || 'TY',
              year_label: c.year_label || c.year_code || 'TY',
              subject_id: c.subject_id
            });
          }
        });
        assignments.forEach((a) => {
          if (a.class_id && !classMap.has(String(a.class_id))) {
            classMap.set(String(a.class_id), {
              class_id: a.class_id,
              class_name: a.class_name,
              year_code: a.year_code || 'TY',
              year_label: a.year_label || a.year_code || 'TY',
              subject_id: a.subject_id
            });
          }
        });
        const uniqueClasses = Array.from(classMap.values()).sort(
          (a, b) => (YEAR_ORDER[a.year_code] || 9) - (YEAR_ORDER[b.year_code] || 9)
        );
        if (uniqueClasses.length === 0) return null;
        return (
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-500 px-1">Class Year Sections:</span>
            {uniqueClasses.map((cls) => (
              <button
                key={cls.class_id}
                type="button"
                onClick={() => {
                  setFilterClassId(String(cls.class_id));
                  setSelectedClassId(cls.class_id);
                  if (cls.subject_id) setSelectedSubjectId(cls.subject_id);
                }}
                className={`px-3.5 py-1.5 rounded-xl font-bold transition border flex items-center gap-1.5 ${String(filterClassId) === String(cls.class_id)
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
              >
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-black ${String(filterClassId) === String(cls.class_id)
                      ? 'bg-white/20 text-white'
                      : 'bg-indigo-100 text-indigo-700'
                    }`}
                >
                  {cls.year_code}
                </span>
                <span>{cls.class_name}</span>
              </button>
            ))}
          </div>
        );
      })()}

      {/* Coursework Cards Grid */}
      {loading ? (
        <div className="p-12 text-center">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      ) : assignments.filter((a) => !filterClassId || String(a.class_id) === String(filterClassId)).length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs">
          <FileSpreadsheet className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-700">No {workType}s published for this class yet</h3>
          <p className="text-xs text-slate-400 mt-1">
            Click "New {workType === 'assignment' ? 'Assignment' : 'Lab Experiment'}" to upload problem statements.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assignments
            .filter((a) => !filterClassId || String(a.class_id) === String(filterClassId))
            .map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-md transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {item.year_code && (
                        <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-800 text-white">
                          {item.year_code}
                        </span>
                      )}
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono">
                        {item.subject_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-indigo-700 bg-indigo-50/80 border border-indigo-200/80 px-2 py-0.5 rounded-md shadow-2xs">
                        {item.max_marks} Marks
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(item)}
                        className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition"
                        title="Edit Marks, Submission Window & Deadline"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAssignment(item.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition"
                        title="Delete Posted Coursework & Materials"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-bold text-slate-800 text-sm leading-snug line-clamp-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {item.description || 'No description provided.'}
                  </p>

                  {/* Attachments preview with View, Download, and Delete Material */}
                  {item.attachments?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200/80 shadow-2xs"
                        >
                          <FileText className="w-3.5 h-3.5 text-indigo-600" />
                          <span className="truncate max-w-[110px]" title={att.original_name}>{att.original_name}</span>
                          <div className="flex items-center gap-1 border-l border-slate-200 pl-1 ml-0.5">
                            <button
                              type="button"
                              onClick={() => setViewingFile(att)}
                              className="p-1 hover:text-indigo-700 hover:bg-white rounded transition"
                              title="View Document"
                            >
                              <Eye className="w-3.5 h-3.5 text-indigo-600" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownload(att.file_name)}
                              className="p-1 hover:text-slate-900 hover:bg-white rounded transition"
                              title="Download Document"
                            >
                              <Download className="w-3.5 h-3.5 text-slate-500" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMaterial(att.id, att.original_name)}
                              className="p-1 hover:text-rose-600 hover:bg-white rounded transition"
                              title="Delete Posted Material"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 gap-2">
                    <div className="space-y-0.5">
                      {item.submission_start && (
                        <span className="flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                          <Clock className="w-3 h-3 text-emerald-500" />
                          Opens {new Date(item.submission_start).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                      <span className="flex items-center gap-1 font-medium">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        Due {new Date(item.due_date).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <span className="font-bold text-indigo-600 shrink-0">
                      {item.submission_count} Submitted
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenSubmissions(item)}
                    className="w-full py-2 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View & Grade Submissions
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title={`Create New ${workType === 'assignment' ? 'Assignment' : 'Practical Lab Experiment'}`}
        maxWidth="max-w-2xl"
      >
        {formError && (
          <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Lab Experiment 4: B-Tree Indexing Implementation"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class & Subject Allocation</label>
              <select
                value={`${selectedClassId}:${selectedSubjectId}`}
                onChange={(e) => {
                  const [cid, sid] = e.target.value.split(':');
                  setSelectedClassId(cid);
                  setSelectedSubjectId(sid);
                }}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              >
                {assignedClasses.map((a) => (
                  <option key={a.id} value={`${a.class_id}:${a.subject_id}`}>
                    {a.year_code ? `[${a.year_code}] ` : ''}{a.class_name} — {a.subject_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-semibold text-slate-700">
                  Total Marks <span className="text-indigo-600 font-normal">(Teacher Decided)</span>
                </label>
                <div className="flex items-center gap-1">
                  {[10, 15, 20, 25, 50, 100].map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      onClick={() => setMaxMarks(pts)}
                      className={`px-1.5 py-0.5 text-[10px] rounded font-bold transition ${Number(maxMarks) === pts
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                    >
                      {pts}m
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min="1"
                max="500"
                required
                placeholder="Enter marks decided by you (e.g. 10, 20, 50, 100)"
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value === '' ? '' : parseInt(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm text-indigo-900 focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Teacher defines the exact total marks for this assignment/lab.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Submission Open Date &amp; Time <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="datetime-local"
                value={submissionStart}
                onChange={(e) => setSubmissionStart(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Leave empty to open immediately, or set exact date &amp; time.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Submission Deadline Date &amp; Time <span className="text-indigo-600 font-normal">(Teacher Decided) *</span>
              </label>
              <input
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Teacher chooses the exact submission closing date &amp; time.
              </p>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Detailed Instructions</label>
            <textarea
              rows={3}
              placeholder="Step-by-step procedures, problem statement, report format..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Reference Material File Upload */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Upload Problem Statements / Reference Documents (PDF, DOC, DOCX up to 20 MB)
            </label>
            <FileUploader onFilesSelected={setUploadedFiles} maxFiles={3} />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-xl hover:bg-slate-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-md shadow-indigo-500/20 disabled:opacity-50"
            >
              {isSubmitting ? 'Uploading & Publishing...' : 'Publish Coursework'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dedicated Section Evaluation Modal */}
      <Modal
        isOpen={isSubmissionsOpen}
        onClose={() => setIsSubmissionsOpen(false)}
        title={`${selectedAssignment?.title || 'Coursework'} — Evaluation & Submissions`}
        maxWidth="max-w-6xl"
      >
        <div className="space-y-4">
          {selectedAssignment && (
            <CourseworkEvaluationTable
              assignmentId={selectedAssignment.id}
              onSaved={fetchAssignments}
            />
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setIsSubmissionsOpen(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit Coursework & Teacher Decided Marks Modal */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title={`Edit Coursework: ${editingAssignment?.title}`}
        maxWidth="max-w-lg"
      >
        {editError && (
          <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{editError}</span>
          </div>
        )}

        <form onSubmit={handleSaveEdit} className="space-y-4 text-xs font-sans">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Coursework Title</label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-semibold text-slate-700">
                Maximum Marks <span className="text-indigo-600 font-bold">(Teacher Defined)</span>
              </label>
              <div className="flex items-center gap-1">
                {[10, 15, 20, 25, 50, 100].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setEditMaxMarks(pts)}
                    className={`px-1.5 py-0.5 text-[10px] rounded font-bold transition ${Number(editMaxMarks) === pts
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                  >
                    {pts}m
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min="1"
              max="500"
              required
              placeholder="e.g. 10, 20, 50, 100"
              value={editMaxMarks}
              onChange={(e) => setEditMaxMarks(e.target.value === '' ? '' : parseInt(e.target.value))}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm text-indigo-900 focus:ring-2 focus:ring-indigo-500"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Change the total marks for this assessment. Submissions will be graded out of this number.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Submission Open Date &amp; Time</label>
              <input
                type="datetime-local"
                value={editSubmissionStart}
                onChange={(e) => setEditSubmissionStart(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Deadline Date &amp; Time *</label>
              <input
                type="datetime-local"
                required
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description / Instructions</label>
            <textarea
              rows={3}
              value={editInstructions}
              onChange={(e) => setEditInstructions(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => handleDeleteAssignment(editingAssignment.id)}
              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold transition flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Coursework
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditOpen(false)}
                className="px-3.5 py-1.5 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isEditSaving}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-xs transition disabled:opacity-50"
              >
                {isEditSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Document Viewer Modal for reading PDFs and Word Documents */}
      <DocumentViewerModal
        isOpen={!!viewingFile}
        onClose={() => setViewingFile(null)}
        file={viewingFile}
      />
    </div>
  );
};

export default AssignmentManagement;
