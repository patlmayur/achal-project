import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import Modal from '../../components/common/Modal';
import {
  HelpCircle,
  Plus,
  BarChart3,
  Trash2,
  CheckCircle2,
  Clock,
  Calendar,
  AlertCircle,
  Award,
  Pencil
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

const QuizManagement = () => {
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignedClasses, setAssignedClasses] = useState([]);

  // Create Quiz Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [deadline, setDeadline] = useState('');
  const [questions, setQuestions] = useState([
    {
      question_text: '',
      marks: 5,
      options: [
        { option_text: '', is_correct: true },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
        { option_text: '', is_correct: false },
      ]
    }
  ]);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Analytics Modal
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [analyticsData, setAnalyticsData] = useState(null);

  // Edit Quiz / Extend Deadline Modal
  const [editingQuiz, setEditingQuiz] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDuration, setEditDuration] = useState(20);
  const [editDeadline, setEditDeadline] = useState('');
  const [isEditSaving, setIsEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const fetchQuizzes = async () => {
    try {
      setLoading(true);
      const [qRes, aRes] = await Promise.all([
        api.get('/quizzes'),
        api.get('/teacher/assigned-classes')
      ]);
      setQuizzes(qRes.data || []);
      setAssignedClasses(aRes.data || []);
      if (aRes.data?.length > 0) {
        setSelectedClassId(aRes.data[0].class_id);
        setSelectedSubjectId(aRes.data[0].subject_id);
      }
    } catch (err) {
      console.error('Failed to load quizzes', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const addQuestion = () => {
    setQuestions([
      ...questions,
      {
        question_text: '',
        marks: 5,
        options: [
          { option_text: '', is_correct: true },
          { option_text: '', is_correct: false },
          { option_text: '', is_correct: false },
          { option_text: '', is_correct: false },
        ]
      }
    ]);
  };

  const removeQuestion = (index) => {
    if (questions.length === 1) return;
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleQuestionText = (qIndex, text) => {
    const updated = [...questions];
    updated[qIndex].question_text = text;
    setQuestions(updated);
  };

  const handleOptionText = (qIndex, optIndex, text) => {
    const updated = [...questions];
    updated[qIndex].options[optIndex].option_text = text;
    setQuestions(updated);
  };

  const setCorrectOption = (qIndex, optIndex) => {
    const updated = [...questions];
    updated[qIndex].options.forEach((opt, idx) => {
      opt.is_correct = idx === optIndex;
    });
    setQuestions(updated);
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    setFormError('');

    // Validation
    if (!title || !selectedClassId || !selectedSubjectId || !deadline) {
      setFormError('Please fill in title, class, subject, and deadline.');
      return;
    }
    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].question_text.trim()) {
        setFormError(`Question ${i + 1} text is empty.`);
        return;
      }
      for (let j = 0; j < questions[i].options.length; j++) {
        if (!questions[i].options[j].option_text.trim()) {
          setFormError(`Question ${i + 1}, Option ${j + 1} is empty.`);
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      await api.post('/quizzes', {
        title,
        description,
        class_id: selectedClassId,
        subject_id: selectedSubjectId,
        duration_minutes: durationMinutes,
        deadline: new Date(deadline).toISOString(),
        questions,
        is_published: true,
        show_answers: true
      });
      setIsCreateOpen(false);
      fetchQuizzes();
      // Reset
      setTitle('');
      setDescription('');
      setQuestions([
        {
          question_text: '',
          marks: 5,
          options: [
            { option_text: '', is_correct: true },
            { option_text: '', is_correct: false },
            { option_text: '', is_correct: false },
            { option_text: '', is_correct: false },
          ]
        }
      ]);
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to create quiz');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenAnalytics = async (quizId) => {
    try {
      const res = await api.get(`/quizzes/${quizId}/analytics`);
      setAnalyticsData(res.data);
      setIsAnalyticsOpen(true);
    } catch (err) {
      alert('Failed to load quiz analytics');
    }
  };

  const toLocalDateTimeInput = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const handleOpenEditQuiz = (q) => {
    setEditingQuiz(q);
    setEditTitle(q.title || '');
    setEditDuration(q.duration_minutes || 20);
    setEditDeadline(toLocalDateTimeInput(q.deadline));
    setEditError('');
  };

  const handleSaveQuizEdit = async (e) => {
    e.preventDefault();
    if (!editingQuiz || !editDeadline) {
      setEditError('Please provide a valid title and deadline.');
      return;
    }
    try {
      setIsEditSaving(true);
      setEditError('');
      await api.put(`/quizzes/${editingQuiz.id}`, {
        title: editTitle,
        duration_minutes: parseInt(editDuration, 10) || 20,
        deadline: new Date(editDeadline).toISOString()
      });
      setEditingQuiz(null);
      fetchQuizzes();
    } catch (err) {
      setEditError(err.response?.data?.error || 'Failed to update quiz deadline');
    } finally {
      setIsEditSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">Online Quiz Management</h1>
          <p className="text-xs text-slate-500 mt-1">
            Author multiple-choice examinations, set auto-grading keys, and analyze class score distribution.
          </p>
        </div>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-semibold text-xs shadow-md shadow-indigo-500/20 flex items-center gap-2 transition"
        >
          <Plus className="w-4 h-4" />
          Create Online Quiz
        </button>
      </div>

      {/* Quizzes List */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          </div>
        ) : quizzes.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            No quizzes created yet. Click "Create Online Quiz" to publish your first assessment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                <tr>
                  <th className="py-3.5 px-4">Quiz Title</th>
                  <th className="py-3.5 px-4">Subject & Class</th>
                  <th className="py-3.5 px-4">Duration & Marks</th>
                  <th className="py-3.5 px-4">Submissions</th>
                  <th className="py-3.5 px-4">Deadline</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quizzes.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50 transition">
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-800 text-sm">{q.title}</p>
                      <p className="text-slate-400 text-[11px] line-clamp-1">{q.description || 'MCQ assessment'}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-700">{q.subject_name}</span>
                      <span className="block text-[11px] text-slate-400">{q.class_name}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-indigo-600">{q.total_marks} Marks</span>
                      <span className="block text-[11px] text-slate-400">{q.duration_minutes} Mins • {q.question_count} Questions</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">
                        {q.attempt_count} Attempts
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      <div>
                        {q.deadline ? new Date(q.deadline).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'No deadline'}
                      </div>
                      {q.deadline && (
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            new Date(q.deadline) < new Date()
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {new Date(q.deadline) < new Date() ? 'Closed' : 'Active'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => handleOpenEditQuiz(q)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition flex items-center gap-1"
                          title="Edit or Extend Deadline"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Extend
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAnalytics(q.id)}
                          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl font-bold text-xs transition flex items-center gap-1.5"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          Analytics
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Quiz Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Author New Online Quiz"
        maxWidth="max-w-4xl"
      >
        {formError && (
          <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleCreateQuiz} className="space-y-6 text-xs">
          {/* Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Quiz Title</label>
              <input
                type="text"
                required
                placeholder="e.g. DBMS Unit 2: SQL & Relational Algebra"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>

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
              <label className="block font-semibold text-slate-700 mb-1">Duration (Minutes)</label>
              <input
                type="number"
                min="5"
                max="180"
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(parseInt(e.target.value))}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Submission Deadline</label>
              <input
                type="datetime-local"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Brief Description (Optional)</label>
              <input
                type="text"
                placeholder="Instructions or syllabus topics..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Dynamic Questions List */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm">
                Objective MCQ Questions ({questions.length})
              </h3>
              <button
                type="button"
                onClick={addQuestion}
                className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl font-bold text-xs flex items-center gap-1 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Another Question
              </button>
            </div>

            <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
              {questions.map((q, qIdx) => (
                <div key={qIdx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-700 text-xs">Question #{qIdx + 1}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">Marks:</span>
                      <input
                        type="number"
                        min="1"
                        value={q.marks}
                        onChange={(e) => {
                          const updated = [...questions];
                          updated[qIdx].marks = parseInt(e.target.value) || 1;
                          setQuestions(updated);
                        }}
                        className="w-14 px-2 py-1 bg-white border border-slate-200 rounded-lg text-center font-bold"
                      />
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeQuestion(qIdx)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    required
                    placeholder="Enter question text..."
                    value={q.question_text}
                    onChange={(e) => handleQuestionText(qIdx, e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium focus:ring-1 focus:ring-indigo-500"
                  />

                  {/* 4 Options */}
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Select radio button to designate the correct answer:
                    </p>
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct_${qIdx}`}
                          checked={opt.is_correct}
                          onChange={() => setCorrectOption(qIdx, optIdx)}
                          className="w-4 h-4 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <span className="w-5 font-bold text-slate-400 text-xs">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <input
                          type="text"
                          required
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          value={opt.option_text}
                          onChange={(e) => handleOptionText(qIdx, optIdx, e.target.value)}
                          className={`flex-1 px-3 py-1.5 rounded-xl border text-xs ${
                            opt.is_correct
                              ? 'bg-emerald-50/60 border-emerald-300 font-semibold text-emerald-900'
                              : 'bg-white border-slate-200'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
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
              {isSubmitting ? 'Publishing Quiz...' : 'Save & Publish Quiz'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Analytics Modal */}
      <Modal
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        title={`Quiz Analytics: ${analyticsData?.quiz?.title || ''}`}
        maxWidth="max-w-4xl"
      >
        {analyticsData && (
          <div className="space-y-6 text-xs">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100">
                <span className="text-[11px] text-indigo-600 font-medium">Participation</span>
                <p className="text-xl font-bold text-indigo-900 mt-0.5">
                  {analyticsData.total_attempts} / {analyticsData.total_students}
                </p>
                <span className="text-[10px] text-indigo-500 font-semibold">{analyticsData.participation_rate}% Rate</span>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                <span className="text-[11px] text-emerald-600 font-medium">Highest Score</span>
                <p className="text-xl font-bold text-emerald-900 mt-0.5">{analyticsData.highest_score} pts</p>
                <span className="text-[10px] text-emerald-500 font-semibold">Top score</span>
              </div>
              <div className="p-3 rounded-2xl bg-purple-50 border border-purple-100">
                <span className="text-[11px] text-purple-600 font-medium">Class Average</span>
                <p className="text-xl font-bold text-purple-900 mt-0.5">{analyticsData.average_score} pts</p>
                <span className="text-[10px] text-purple-500 font-semibold">Mean score</span>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100">
                <span className="text-[11px] text-rose-600 font-medium">Lowest Score</span>
                <p className="text-xl font-bold text-rose-900 mt-0.5">{analyticsData.lowest_score} pts</p>
                <span className="text-[10px] text-rose-500 font-semibold">Min score</span>
              </div>
            </div>

            {/* Distribution Chart */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <h4 className="font-bold text-slate-800 mb-2">Score Distribution (Percentage Brackets)</h4>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analyticsData.distribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', fontSize: '11px' }} />
                    <Bar dataKey="count" name="Students in Bracket" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Student Scores Table */}
            <div>
              <h4 className="font-bold text-slate-800 mb-2">Individual Student Attempts</h4>
              <div className="max-h-60 overflow-y-auto border border-slate-100 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Roll No</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 px-3">Percentage</th>
                      <th className="py-2.5 px-3 text-right">Submitted At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analyticsData.attempts.map((att) => (
                      <tr key={att.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{att.roll_number}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-800">{att.student_name}</td>
                        <td className="py-2.5 px-3 font-bold text-indigo-600">
                          {att.score} / {att.total_marks}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-700">{att.percentage}%</td>
                        <td className="py-2.5 px-3 text-right text-slate-400 font-mono">
                          {att.submit_time ? new Date(att.submit_time).toLocaleString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' }) : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setIsAnalyticsOpen(false)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold"
              >
                Close Analytics
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit / Extend Quiz Deadline Modal */}
      <Modal
        isOpen={!!editingQuiz}
        onClose={() => setEditingQuiz(null)}
        title={`Edit / Extend Quiz: ${editingQuiz?.title || ''}`}
        maxWidth="max-w-md"
      >
        {editError && (
          <div className="mb-3 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{editError}</span>
          </div>
        )}
        <form onSubmit={handleSaveQuizEdit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Quiz Title</label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Duration (Minutes)</label>
            <input
              type="number"
              min="1"
              required
              value={editDuration}
              onChange={(e) => setEditDuration(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Submission Deadline</label>
            <input
              type="datetime-local"
              required
              value={editDeadline}
              onChange={(e) => setEditDeadline(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditingQuiz(null)}
              className="px-4 py-2 border border-slate-200 rounded-xl hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isEditSaving}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-xs disabled:opacity-50"
            >
              {isEditSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default QuizManagement;
