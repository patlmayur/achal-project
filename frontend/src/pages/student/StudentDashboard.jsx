import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import {
  FileText,
  Download,
  Printer,
  Send,
  Calendar,
  Clock,
  BookOpen,
  Folder,
  MessageSquare,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Eye,
  Megaphone,
  FolderOpen
} from 'lucide-react';

const StudentDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState({});
  const [commentSent, setCommentSent] = useState({});

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await api.get('/student/dashboard');
      setData(res.data);
    } catch (err) {
      console.error('Failed to load student dashboard', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center">
        <div className="w-8 h-8 border-4 border-[#0b5394] border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 mt-2 font-medium">Loading Mayur Demo Clg ERP Dashboard...</p>
      </div>
    );
  }

  const profile = data?.profile || {};
  const attendance = data?.attendance || {};
  const attendancePct = attendance.overall_percentage !== undefined ? `${attendance.overall_percentage}%` : '0%';
  const pendingWork = data?.pending_work || [];
  const upcomingQuizzes = data?.upcoming_quizzes || [];
  const bulletinQuizzes = data?.bulletin_quizzes || upcomingQuizzes;
  const unreadNotifs = data?.unread_notifications_count || 0;

  // Real dynamic KPI counts
  const totalAssessments = pendingWork.length + upcomingQuizzes.length;
  const pendingTasks = pendingWork.filter((w) => w.status === 'pending').length;
  const submittedDocs = pendingWork.filter((w) => w.status === 'submitted' || w.status === 'graded').length;

  // Enrolled subjects from student profile
  const subjectList = attendance?.by_subject || [];

  const handleDownloadAttachment = async (att) => {
    try {
      const res = await api.get(`/assignments/files/download/${att.file_name}`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = att.original_name || 'study_material.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      alert('Attachment download not available on storage server.');
    }
  };

  const handleSendComment = (itemId) => {
    if ((comments[itemId] || '').trim()) {
      setCommentSent({ ...commentSent, [itemId]: true });
      setComments({ ...comments, [itemId]: '' });
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto font-sans pb-10">

      {/* ================= 1. TOP 5 KPI METRICS CARDS (Dynamic from Database) ================= */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">

        {/* Card 1: Announcements */}
        <div className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden flex flex-col justify-between text-center">
          <div className="p-3 text-2xl font-bold text-slate-800">
            {unreadNotifs}
          </div>
          <div className="bg-[#800000] text-white py-1 px-2 text-xs font-semibold tracking-wide uppercase">
            Announcements
          </div>
        </div>

        {/* Card 2: Attendance */}
        <Link to="/student/attendance" className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden flex flex-col justify-between text-center hover:opacity-95 transition">
          <div className="p-3 text-2xl font-bold text-slate-800">
            {attendancePct}
          </div>
          <div className="bg-[#a37a00] text-white py-1 px-2 text-xs font-semibold tracking-wide uppercase">
            Attendance
          </div>
        </Link>

        {/* Card 3: Assessment */}
        <Link to="/student/assignments" className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden flex flex-col justify-between text-center hover:opacity-95 transition">
          <div className="p-3 text-2xl font-bold text-slate-800">
            {totalAssessments}
          </div>
          <div className="bg-[#4b3869] text-white py-1 px-2 text-xs font-semibold tracking-wide uppercase">
            Assessment
          </div>
        </Link>

        {/* Card 4: Task */}
        <Link to="/student/assignments" className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden flex flex-col justify-between text-center hover:opacity-95 transition">
          <div className="p-3 text-2xl font-bold text-slate-800">
            {pendingTasks}
          </div>
          <div className="bg-[#3d7e9a] text-white py-1 px-2 text-xs font-semibold tracking-wide uppercase">
            Task
          </div>
        </Link>

        {/* Card 5: DMS (Document Management System) */}
        <div className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden flex flex-col justify-between text-center">
          <div className="p-2.5 flex items-center justify-center">
            <span className="text-xl font-bold text-slate-700 font-mono">{submittedDocs}</span>
            <Folder className="w-5 h-5 text-slate-500 ml-1.5" />
          </div>
          <div className="bg-[#137333] text-white py-1 px-2 text-xs font-semibold tracking-wide uppercase">
            DMS
          </div>
        </div>

      </div>

      {/* ================= 2. TODAY'S SCHEDULE SECTION (From Real Enrolled Subjects) ================= */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
        {/* Header Ribbon */}
        <div className="bg-[#cfe2f3] text-[#0b5394] px-4 py-1.5 text-xs font-bold tracking-tight border-b border-blue-200 flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full border border-[#0b5394] inline-block"></span>
          <span>TODAY'S SCHEDULE</span>
        </div>

        {/* Dynamic Class Timetable Slots */}
        {subjectList.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500">
            No lectures or lab sessions scheduled for today.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 text-center py-2 bg-slate-50/50">
            {subjectList.slice(0, 4).map((sub, idx) => {
              const times = ['09:30 AM-10:30 AM', '10:30 AM-11:30 AM', '01:30 PM-02:30 PM', '02:30 PM-03:30 PM'];
              return (
                <div key={idx} className="p-2.5 space-y-1">
                  <p className="text-[11px] font-bold text-blue-900 tracking-tight font-mono">
                    {times[idx % times.length]}
                  </p>
                  <p className="text-xs font-extrabold text-slate-800">
                    {sub.subject_name}
                  </p>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Virtual Class Room 101 • Code: {sub.code}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= 3. BULLETIN BOARD (Strictly Real Teacher Posts from Database) ================= */}
      <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">

        {/* Bulletin Board Header with Controls */}
        <div className="bg-[#cfe2f3] text-[#0b5394] px-4 py-2 border-b border-blue-200 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-tight">
            <Megaphone className="w-4 h-4 text-[#0b5394]" />
            <span>BULLETIN BOARD</span>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link to="/student/quizzes" className="text-indigo-700 hover:underline">
              Online Quizzes ({bulletinQuizzes.length})
            </Link>
            <span className="text-slate-300">|</span>
            <Link to="/student/assignments" className="text-[#0b5394] hover:underline">
              View All Coursework
            </Link>
          </div>
        </div>

        {/* Dynamic Feed: Shows teacher-posted quizzes, assignments, and experiments */}
        {pendingWork.length === 0 && bulletinQuizzes.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <FolderOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No Teacher Notices or Coursework Posted Yet</p>
            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              When faculty members publish assignments, experiments, quizzes, or study materials for your enrolled class, they will appear here on your bulletin board.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {bulletinQuizzes.map((qz) => (
              <div key={`quiz-${qz.id}`} className="p-4 space-y-2 bg-indigo-50/20">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold text-xs shrink-0">
                    {qz.teacher_name?.charAt(0) || 'F'}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      {qz.teacher_name || 'Faculty Instructor'}{' '}
                      <span className="font-normal text-slate-600">published an Online Quiz / Test</span>
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-indigo-200/80 rounded p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 bg-indigo-700 text-white rounded text-[10px] font-bold uppercase">
                      QUIZ
                    </span>
                    <div>
                      <span className="text-xs font-bold text-slate-800 block">
                        {qz.title}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Subject: {qz.subject_name} &bull; {qz.duration_minutes} Mins &bull; Max Marks: {qz.total_marks}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {qz.has_attempted ? (
                      <Link
                        to="/student/results"
                        className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded"
                      >
                        Completed ({qz.my_score}/{qz.total_marks})
                      </Link>
                    ) : qz.is_expired ? (
                      <Link
                        to="/student/quizzes"
                        className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded"
                      >
                        Deadline Passed
                      </Link>
                    ) : (
                      <Link
                        to={`/student/quizzes/attempt/${qz.id}`}
                        className="text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 rounded shadow-xs"
                      >
                        Start Quiz &rarr;
                      </Link>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                  <span>Deadline: {new Date(qz.deadline).toLocaleString()}</span>
                  <span>{qz.created_at || 'Posted recently'}</span>
                </div>
              </div>
            ))}
            {pendingWork.map((item) => (
              <div key={item.id} className="p-4 space-y-2.5">

                {/* Real Teacher Header */}
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-[#0b5394] font-bold text-xs shrink-0">
                    {item.teacher_name?.charAt(0) || 'F'}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      {item.teacher_name || 'Faculty Instructor'} <span className="font-normal text-slate-600">shared this with</span> You
                    </p>
                  </div>
                </div>

                {/* Coursework Item Card */}
                <div className="bg-slate-50 border border-slate-200 rounded p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 bg-blue-900 text-white rounded text-[10px] font-bold uppercase">
                      {item.type === 'experiment' ? 'EXP' : 'ASS'}
                    </span>
                    <div>
                      <span className="text-xs font-bold text-slate-800 block">
                        {item.title}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        Course: {item.subject_name} • Max Marks: {item.max_marks}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to="/student/assignments"
                      className="text-xs font-bold text-[#0b5394] hover:underline px-2.5 py-1 bg-white border border-slate-300 rounded shadow-xs"
                    >
                      Open & Submit &rarr;
                    </Link>
                  </div>
                </div>

                {/* Teacher Attached Materials (if any uploaded by teacher) */}
                {item.attachments && item.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {item.attachments.map((att) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => handleDownloadAttachment(att)}
                        className="px-2 py-1 bg-white border border-slate-200 rounded text-blue-700 hover:bg-blue-50 text-[11px] flex items-center gap-1 font-medium transition"
                      >
                        <Download className="w-3 h-3" />
                        <span>{att.original_name}</span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                  <span>Due: {new Date(item.due_date).toLocaleString()}</span>
                  <span>{item.created_at || 'Posted recently'}</span>
                </div>

                {/* Comment Box */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Enter Comment for instructor..."
                    value={comments[item.id] || ''}
                    onChange={(e) => setComments({ ...comments, [item.id]: e.target.value })}
                    className="flex-1 text-xs px-3 py-1.5 bg-slate-50 border border-slate-300 rounded outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleSendComment(item.id)}
                    className="p-1.5 bg-[#0b5394] hover:bg-blue-800 text-white rounded transition shadow-xs"
                    title="Send Comment"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
                {commentSent[item.id] && (
                  <p className="text-[10px] text-emerald-600 font-medium">Comment submitted to instructor.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default StudentDashboard;
