import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Modal from '../../components/common/Modal';
import FileUploader from '../../components/common/FileUploader';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';
import {
  Download,
  UploadCloud,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Award,
  FileText,
  Search,
  Filter,
  Eye,
  RefreshCw,
  FolderOpen
} from 'lucide-react';

const StudentAssignments = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [viewingFile, setViewingFile] = useState(null);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadError, setUploadError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const fetchCoursework = async () => {
    try {
      setLoading(true);
      // Fetch only actual assignments & experiments created by faculty in the database
      const res = await api.get('/assignments');
      setItems(res.data || []);
    } catch (err) {
      console.error('Failed to load coursework from server', err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoursework();
  }, []);

  const handleOpenSubmitModal = (item) => {
    setSelectedItem(item);
    setUploadFiles([]);
    setUploadError('');
    setIsSubmitOpen(true);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      setUploadError('Please select a PDF, DOC, or DOCX document to submit (up to 20 MB).');
      return;
    }

    setIsSubmitting(true);
    setUploadError('');

    try {
      const formData = new FormData();
      uploadFiles.forEach((f) => formData.append('files', f));

      await api.post(`/assignments/${selectedItem.id}/submit`, formData);

      // Refresh real assignments from database
      await fetchCoursework();
      setIsSubmitOpen(false);
      setUploadFiles([]);
    } catch (err) {
      setUploadError(err.response?.data?.error || 'Submission failed. Please check document size and format.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownload = async (file) => {
    try {
      setIsDownloading(true);
      const res = await api.get(`/assignments/files/download/${file.file_name}`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', file.original_name || file.file_name || 'document.pdf');
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Could not download file. It may not be present on server storage.');
    } finally {
      setIsDownloading(false);
    }
  };

  const formatDateRange = (dueDateStr, submissionStartStr, createdAtStr) => {
    if (!dueDateStr) return 'Teacher Evaluated';
    try {
      const due = new Date(dueDateStr);
      const formatOpt = { month: 'short', day: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true };
      const dueLabel = due.toLocaleString('en-US', formatOpt);
      const openRef = submissionStartStr || createdAtStr;
      if (!openRef) return `Due: ${dueLabel}`;
      const start = new Date(openRef);
      return `${start.toLocaleString('en-US', formatOpt)} - ${dueLabel}`;
    } catch (e) {
      return dueDateStr;
    }
  };

  const filteredItems = items.filter((item) => {
    const course = item.subject_name || '';
    const title = item.title || '';
    const code = item.subject_code || '';
    const q = searchQuery.toLowerCase();
    return course.toLowerCase().includes(q) || title.toLowerCase().includes(q) || code.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-3 font-sans pb-10">

      {/* Top Header matching Screenshot 3 */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Blue badge button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="bg-[#0b5394] text-white px-4 py-1.5 rounded font-bold text-xs tracking-tight shadow-xs flex items-center gap-1.5"
          >
            <span>Assignments</span>
          </button>
        </div>

        {/* Right side test pill button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/student/quizzes')}
            className="bg-[#1a2332] hover:bg-[#0f172a] text-white px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-xs transition"
          >
            Current Online Test
          </button>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="bg-white border border-slate-200 rounded p-2 flex items-center justify-between gap-4 text-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search Course, Code, or Assessment Name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1 bg-slate-50 border border-slate-200 rounded text-xs outline-none focus:border-blue-500"
          />
        </div>
        <div className="text-slate-500 text-[11px] font-medium hidden sm:block">
          Showing <strong>{filteredItems.length}</strong> active coursework records from faculty
        </div>
      </div>

      {/* Main Table matching Screenshot 3 format */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-7 h-7 border-3 border-[#0b5394] border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs text-slate-500 mt-2">Loading posted coursework from faculty...</p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No Assignments or Experiments Posted Yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Your instructors have not published any coursework tasks for your enrolled division yet. When a teacher creates an assignment or laboratory experiment, it will appear here immediately.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f8fafc] text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                <th className="py-2.5 px-3 w-12 text-center border-r border-slate-200">Sr.No</th>
                <th className="py-2.5 px-3 w-28 border-r border-slate-200">Code</th>
                <th className="py-2.5 px-4 w-72 border-r border-slate-200">Course Name</th>
                <th className="py-2.5 px-4 border-r border-slate-200">Assessment Name</th>
                <th className="py-2.5 px-4 w-72 border-r border-slate-200">Submission Date</th>
                <th className="py-2.5 px-3 w-32 border-r border-slate-200">Instructor / Remark</th>
                <th className="py-2.5 px-3 w-32 text-center">Assignment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px] text-slate-700">
              {filteredItems.map((row, idx) => {
                const sub = row.my_submission;
                const isSubmitted = sub && (sub.status === 'submitted' || sub.status === 'graded');

                return (
                  <tr
                    key={row.id}
                    onClick={() => handleOpenSubmitModal(row)}
                    className="hover:bg-blue-50/60 cursor-pointer transition"
                    title="Click to view details or upload document"
                  >
                    <td className="py-2 px-3 text-center border-r border-slate-100 font-mono text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-100 font-semibold text-slate-800">
                      {row.subject_code || 'CS-301'}
                    </td>
                    <td className="py-2 px-4 border-r border-slate-100 font-medium">
                      {row.subject_name || 'General Engineering'}
                    </td>
                    <td className="py-2 px-4 border-r border-slate-100 font-semibold text-blue-900 hover:underline">
                      {row.title}
                    </td>
                    <td className="py-2 px-4 border-r border-slate-100 text-slate-600 font-mono text-[10px]">
                      {formatDateRange(row.due_date, row.submission_start, row.created_at)}
                    </td>
                    <td className="py-2 px-3 border-r border-slate-100 text-slate-600">
                      {row.teacher_name || 'Faculty'}
                    </td>
                    <td className="py-2 px-3 text-center font-bold">
                      {isSubmitted ? (
                        <span className="text-[#008000]">Submitted</span>
                      ) : row.submission_start && new Date(row.submission_start) > new Date() ? (
                        <span className="text-amber-700">Scheduled</span>
                      ) : (
                        <span className="text-[#cc0000]">Not Submitted</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Submission & Marks Modal */}
      {isSubmitOpen && selectedItem && (
        <Modal
          isOpen={isSubmitOpen}
          onClose={() => setIsSubmitOpen(false)}
          title={`Assessment: ${selectedItem.title}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs font-sans">
            {/* Meta */}
            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-slate-500 text-[11px]">Course</p>
                <p className="font-bold text-slate-800">{selectedItem.subject_name}</p>
              </div>
              <div>
                <p className="text-slate-500 text-[11px]">Subject Code</p>
                <p className="font-mono font-bold text-slate-800">{selectedItem.subject_code || 'CS-301'}</p>
              </div>
              <div>
                <p className="text-slate-500 text-[11px]">Instructor</p>
                <p className="font-semibold text-slate-700">{selectedItem.teacher_name || 'Faculty'}</p>
              </div>
              <div>
                <p className="text-slate-500 text-[11px]">Submission Status</p>
                <p
                  className={`font-bold ${selectedItem.my_submission ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                >
                  {selectedItem.my_submission ? 'Submitted' : 'Pending Submission'}
                </p>
              </div>
            </div>

            {/* Teacher Instructions & Attached Materials if any */}
            {selectedItem.instructions && (
              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-blue-900 text-xs">
                <p className="font-bold mb-0.5">Faculty Instructions:</p>
                <p className="text-slate-700">{selectedItem.instructions}</p>
              </div>
            )}

            {selectedItem.attachments && selectedItem.attachments.length > 0 && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                <p className="font-bold text-slate-700 text-xs">Faculty Attached Study Materials:</p>
                <div className="flex flex-wrap gap-2">
                  {selectedItem.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs shadow-2xs"
                    >
                      <FileText className="w-3.5 h-3.5 text-blue-700" />
                      <span className="font-medium text-slate-700 max-w-[140px] truncate" title={att.original_name}>
                        {att.original_name}
                      </span>
                      <div className="flex items-center gap-1 border-l border-slate-200 pl-1.5 ml-1">
                        <button
                          type="button"
                          onClick={() => setViewingFile(att)}
                          className="px-1.5 py-0.5 hover:bg-blue-50 text-blue-700 rounded text-[11px] font-bold flex items-center gap-1 transition"
                          title="View / Read Document"
                        >
                          <Eye className="w-3 h-3" /> View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(att)}
                          className="px-1.5 py-0.5 hover:bg-slate-100 text-slate-600 rounded text-[11px] font-semibold flex items-center gap-1 transition"
                          title="Download Document"
                        >
                          <Download className="w-3 h-3" /> Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Teacher Marks & Feedback if graded */}
            {selectedItem.my_submission?.marks_obtained !== undefined && selectedItem.my_submission?.marks_obtained !== null && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-emerald-900">
                <div className="flex items-center justify-between">
                  <span className="font-bold flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-700" /> Faculty Marks Awarded
                  </span>
                  <span className="text-sm font-black font-mono">
                    {selectedItem.my_submission.marks_obtained} / {selectedItem.max_marks || 25}
                  </span>
                </div>
                {selectedItem.my_submission.feedback && (
                  <p className="text-[11px] text-emerald-800 mt-1">
                    <strong>Faculty Feedback:</strong> {selectedItem.my_submission.feedback}
                  </p>
                )}
              </div>
            )}

            {/* If student already submitted files */}
            {selectedItem.my_submission?.files && selectedItem.my_submission.files.length > 0 && (
              <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg space-y-1.5">
                <p className="font-bold text-emerald-900 text-xs">Your Uploaded Document:</p>
                <div className="space-y-1.5">
                  {selectedItem.my_submission.files.map((f, i) => (
                    <div key={i} className="flex items-center justify-between bg-white border border-emerald-200/80 rounded-lg p-2 text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span className="font-mono text-slate-700 truncate">{f.original_name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <button
                          type="button"
                          onClick={() => setViewingFile(f)}
                          className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded font-bold text-xs flex items-center gap-1 transition shadow-2xs"
                          title="View your uploaded document"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(f)}
                          className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded font-semibold text-xs flex items-center gap-1 transition"
                          title="Download a copy"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Document Upload Section */}
            <div>
              <h4 className="font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                <UploadCloud className="w-4 h-4 text-blue-700" />
                {selectedItem.my_submission ? 'Re-upload / Replace Document' : 'Upload Coursework Document'}
              </h4>
              {selectedItem.submission_start && new Date(selectedItem.submission_start) > new Date() ? (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs">
                  Submissions for this coursework will open on{' '}
                  <strong>{new Date(selectedItem.submission_start).toLocaleString()}</strong> (set by instructor).
                </div>
              ) : (
                <>
                  <p className="text-slate-500 text-[11px] mb-2">
                    Supported formats: <strong>PDF, DOC, DOCX</strong> (Up to 20MB).
                  </p>

                  {uploadError && (
                    <div className="mb-3 p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  <form onSubmit={handleUploadSubmit} className="space-y-3">
                    <FileUploader
                      files={uploadFiles}
                      setFiles={setUploadFiles}
                      onFilesSelected={setUploadFiles}
                      maxSizeMB={20}
                      allowedExtensions={['.pdf', '.doc', '.docx']}
                    />

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setIsSubmitOpen(false)}
                        className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 hover:bg-slate-100 text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting || uploadFiles.length === 0}
                        className="px-4 py-1.5 bg-[#0b5394] hover:bg-blue-800 text-white rounded font-bold text-xs shadow-xs transition disabled:opacity-50"
                      >
                        {isSubmitting ? 'Uploading Document...' : 'Submit Assessment'}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Document Viewer Modal for reading PDFs and Word Documents */}
      <DocumentViewerModal
        isOpen={!!viewingFile}
        onClose={() => setViewingFile(null)}
        file={viewingFile}
      />

    </div>
  );
};

export default StudentAssignments;
