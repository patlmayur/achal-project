import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import StudentAvatar from '../../components/common/StudentAvatar';
import DocumentViewerModal from '../../components/common/DocumentViewerModal';
import CourseworkEvaluationTable from '../../components/teacher/CourseworkEvaluationTable';
import {
  FileSpreadsheet,
  FlaskConical,
  LayoutGrid,
  ListChecks,
  FileText,
  Eye,
  CheckCircle2,
  Search,
  ArrowRight,
  GraduationCap
} from 'lucide-react';

const YEAR_ORDER = { FY: 1, SY: 2, TY: 3, BE: 4 };

const Grading = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState({
    assignments: [],
    submissions: [],
    students: [],
    classes: []
  });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('sections'); // 'sections' | 'summary'
  const [selectedYearCode, setSelectedYearCode] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(
    searchParams.get('assignmentId') ? Number(searchParams.get('assignmentId')) : null
  );
  const [summarySearch, setSummarySearch] = useState('');
  const [viewingFile, setViewingFile] = useState(null);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const res = await api.get('/assignments/teacher/submissions');
      const payload = res.data || { assignments: [], submissions: [], students: [], classes: [] };
      setData(payload);

      const classes = payload.classes || [];
      const assigns = payload.assignments || [];

      // If URL specifies an assignmentId, focus its year & class automatically
      const urlId = searchParams.get('assignmentId') ? Number(searchParams.get('assignmentId')) : null;
      const targetAssign = urlId ? assigns.find((a) => a.id === urlId) : null;

      if (targetAssign) {
        setSelectedYearCode(targetAssign.year_code || 'TY');
        setSelectedClassId(String(targetAssign.class_id));
        setSelectedAssignmentId(targetAssign.id);
      } else if (classes.length > 0) {
        const sortedClasses = [...classes].sort(
          (a, b) => (YEAR_ORDER[a.year_code] || 9) - (YEAR_ORDER[b.year_code] || 9)
        );
        if (!selectedYearCode || !sortedClasses.some((c) => c.year_code === selectedYearCode)) {
          setSelectedYearCode(sortedClasses[0].year_code || 'TY');
          setSelectedClassId(String(sortedClasses[0].id));
        }
      }
    } catch (err) {
      console.error('Failed to load submissions overview', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  // Distinct available years from teacher's assigned classes (e.g. FY, SY, TY, BE)
  const yearTabs = useMemo(() => {
    const map = new Map();
    (data.classes || []).forEach((c) => {
      const code = c.year_code || 'TY';
      if (!map.has(code)) {
        map.set(code, {
          code,
          label: c.year_label || code,
          classes: []
        });
      }
      map.get(code).classes.push(c);
    });
    return Array.from(map.values()).sort(
      (a, b) => (YEAR_ORDER[a.code] || 9) - (YEAR_ORDER[b.code] || 9)
    );
  }, [data.classes]);

  const classesInSelectedYear = useMemo(() => {
    const found = yearTabs.find((y) => y.code === selectedYearCode);
    return found ? found.classes : data.classes || [];
  }, [yearTabs, selectedYearCode, data.classes]);

  // Keep selectedClassId synced inside the active year section
  useEffect(() => {
    if (classesInSelectedYear.length === 0) {
      setSelectedClassId('');
      return;
    }
    const stillValid = classesInSelectedYear.some((c) => String(c.id) === String(selectedClassId));
    if (!stillValid) {
      setSelectedClassId(String(classesInSelectedYear[0].id));
    }
  }, [classesInSelectedYear, selectedClassId]);

  // Only assignments & experiments for the selected Year + Class
  const filteredAssignments = useMemo(() => {
    return (data.assignments || []).filter((a) => {
      if (selectedYearCode && a.year_code && a.year_code !== selectedYearCode) return false;
      if (selectedClassId && String(a.class_id) !== String(selectedClassId)) return false;
      return true;
    });
  }, [data.assignments, selectedYearCode, selectedClassId]);

  // Ensure selectedAssignmentId always belongs to the active Year + Class
  useEffect(() => {
    if (filteredAssignments.length === 0) {
      setSelectedAssignmentId(null);
      return;
    }
    const exists = filteredAssignments.some((a) => a.id === Number(selectedAssignmentId));
    if (!exists) {
      setSelectedAssignmentId(filteredAssignments[0].id);
    }
  }, [filteredAssignments, selectedAssignmentId]);

  const assignmentSections = useMemo(
    () => filteredAssignments.filter((a) => a.type === 'assignment'),
    [filteredAssignments]
  );

  const experimentSections = useMemo(
    () => filteredAssignments.filter((a) => a.type === 'experiment'),
    [filteredAssignments]
  );

  // Only students belonging to the selected Year + Class (never mixed!)
  const filteredStudents = useMemo(() => {
    const q = summarySearch.trim().toLowerCase();
    return (data.students || []).filter((s) => {
      if (selectedYearCode && s.year_code && s.year_code !== selectedYearCode) return false;
      if (selectedClassId && String(s.class_id) !== String(selectedClassId)) return false;
      if (q) {
        const hay = `${s.student_name || ''} ${s.roll_number || ''} ${s.prn || ''} ${s.class_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.students, selectedYearCode, selectedClassId, summarySearch]);

  const handleSelectYear = (code) => {
    setSelectedYearCode(code);
    const matchingYear = yearTabs.find((y) => y.code === code);
    if (matchingYear?.classes?.length > 0) {
      setSelectedClassId(String(matchingYear.classes[0].id));
    }
  };

  const handleSelectSection = (id) => {
    setSelectedAssignmentId(id);
    setViewMode('sections');
    setSearchParams({ assignmentId: String(id) });
  };

  const renderSectionButton = (item) => {
    const isSelected = Number(selectedAssignmentId) === item.id;
    const isExp = item.type === 'experiment';
    const uploaded = item.uploaded_count ?? item.submission_count ?? 0;
    const total = item.total_students ?? 0;
    const graded = item.graded_count ?? 0;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectSection(item.id)}
        className={`text-left p-3 rounded-xl border transition flex flex-col justify-between gap-2 ${
          isSelected
            ? isExp
              ? 'bg-purple-50 border-purple-400 ring-2 ring-purple-200 shadow-xs'
              : 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-200 shadow-xs'
            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded font-mono ${
              isExp ? 'bg-purple-100 text-purple-700' : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            {item.subject_code || (isExp ? 'EXP' : 'ASSGN')}
          </span>
          <span className="text-[10px] font-bold text-slate-500">Max {item.max_marks}m</span>
        </div>

        <p className="font-bold text-slate-800 text-xs line-clamp-2 leading-snug">{item.title}</p>

        <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-100">
          <span className="font-bold text-emerald-700">
            {uploaded}/{total} Uploaded
          </span>
          <span className="font-semibold text-purple-700">{graded} Graded</span>
        </div>
      </button>
    );
  };

  const activeClassObj = classesInSelectedYear.find((c) => String(c.id) === String(selectedClassId));

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Header & View Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">
            Coursework Submissions &amp; Evaluation
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Each year (FY / SY / TY / BE) and class division is kept strictly separate—only students and submissions for the selected class year appear here.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl text-xs font-bold self-start">
          <button
            type="button"
            onClick={() => setViewMode('sections')}
            className={`px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 ${
              viewMode === 'sections'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Separate Sections ({filteredAssignments.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('summary')}
            className={`px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 ${
              viewMode === 'summary'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Class Summary Matrix
          </button>
        </div>
      </div>

      {/* Strict Class Year & Division Selector (SY vs TY vs FY vs BE) */}
      {!loading && yearTabs.length > 0 && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 mr-1">
              <GraduationCap className="w-4 h-4 text-indigo-600" />
              Class Year Section:
            </span>
            {yearTabs.map((yr) => {
              const yrStudentCount = (data.students || []).filter(
                (s) => s.year_code === yr.code
              ).length;
              const yrAssignCount = (data.assignments || []).filter(
                (a) => a.year_code === yr.code
              ).length;
              return (
                <button
                  key={yr.code}
                  type="button"
                  onClick={() => handleSelectYear(yr.code)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition border flex items-center gap-2 ${
                    selectedYearCode === yr.code
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{yr.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      selectedYearCode === yr.code
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {yrStudentCount} Stu • {yrAssignCount} Tasks
                  </span>
                </button>
              );
            })}
          </div>

          {classesInSelectedYear.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-500">Division / Class:</span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
              >
                {classesInSelectedYear.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.student_count ?? 0} students)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-slate-500 mt-3">Loading class sections and student submissions...</p>
        </div>
      ) : filteredAssignments.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs text-slate-500 text-sm">
          <p className="font-bold text-slate-700">
            No assignments or practical experiments in {activeClassObj?.name || selectedYearCode || 'this class section'} yet.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Only coursework created specifically for this class year appears here.
          </p>
        </div>
      ) : viewMode === 'sections' ? (
        <div className="space-y-5">
          {/* Separate Sections Selector: Assignments + Practical Experiments */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-4">
            {assignmentSections.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    {selectedYearCode} Assignments Sections ({assignmentSections.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {assignmentSections.map(renderSectionButton)}
                </div>
              </div>
            )}

            {experimentSections.length > 0 && (
              <div className={assignmentSections.length > 0 ? 'pt-3 border-t border-slate-100' : ''}>
                <div className="flex items-center gap-2 mb-2.5">
                  <FlaskConical className="w-4 h-4 text-purple-600" />
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    {selectedYearCode} Practical Experiments Sections ({experimentSections.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {experimentSections.map(renderSectionButton)}
                </div>
              </div>
            )}
          </div>

          {/* Selected Section's Dedicated Evaluation Table */}
          <CourseworkEvaluationTable
            assignmentId={selectedAssignmentId}
            onSaved={fetchOverview}
          />
        </div>
      ) : (
        /* CLASS-YEAR SUMMARY MATRIX */
        <div className="space-y-5">
          {/* Section Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredAssignments.map((item) => {
              const isExp = item.type === 'experiment';
              const uploaded = item.uploaded_count ?? item.submission_count ?? 0;
              const total = item.total_students ?? 0;
              const graded = item.graded_count ?? 0;
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          isExp ? 'bg-purple-100 text-purple-700' : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {isExp ? 'Experiment' : 'Assignment'}
                      </span>
                      <span className="text-[10px] font-bold text-slate-500">
                        Max {item.max_marks} Marks
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-800 text-xs line-clamp-2">{item.title}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">{item.subject_name}</p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Uploaded:</span>
                      <strong className="text-emerald-700">
                        {uploaded} / {total}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Graded:</span>
                      <strong className="text-purple-700">
                        {graded} / {total}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSection(item.id)}
                      className="w-full py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg font-bold flex items-center justify-center gap-1 transition"
                    >
                      Open Evaluation <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Class-Year Students x Coursework Matrix */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-800">
                  {activeClassObj?.name || selectedYearCode} — Student Submission Summary
                </h2>
                <p className="text-[11px] text-slate-500">
                  Showing only {selectedYearCode} students ({filteredStudents.length}) and {selectedYearCode} coursework. Click any header to mark that section.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  placeholder="Search student or roll..."
                  value={summarySearch}
                  onChange={(e) => setSummarySearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                    <th className="py-2.5 px-3 border-r border-slate-200 sticky left-0 bg-slate-100 z-10 min-w-[220px]">
                      Student (Photo &amp; Roll / ERP)
                    </th>
                    {filteredAssignments.map((a) => (
                      <th
                        key={a.id}
                        className="py-2.5 px-3 border-r border-slate-200 min-w-[160px]"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSection(a.id)}
                          className="text-left hover:text-indigo-700 transition group"
                          title="Open this section's evaluation sheet"
                        >
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase mr-1 ${
                              a.type === 'experiment'
                                ? 'bg-purple-100 text-purple-700'
                                : 'bg-indigo-100 text-indigo-700'
                            }`}
                          >
                            {a.type === 'experiment' ? 'EXP' : 'ASSGN'}
                          </span>
                          <span className="font-bold block truncate max-w-[150px] group-hover:underline">
                            {a.title}
                          </span>
                          <span className="text-[10px] font-normal text-slate-400">
                            Max {a.max_marks}m
                          </span>
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.map((stu) => {
                    const cwMap = {};
                    (stu.coursework || []).forEach((c) => {
                      cwMap[c.assignment_id] = c;
                    });
                    return (
                      <tr key={stu.student_id} className="hover:bg-slate-50 transition">
                        <td className="py-2.5 px-3 border-r border-slate-200 sticky left-0 bg-white z-10">
                          <div className="flex items-center gap-2.5">
                            <StudentAvatar
                              photoUrl={stu.student_photo}
                              name={stu.student_name}
                              rollNumber={stu.roll_number}
                              subtitle={stu.class_name}
                              shape="square"
                              size="md"
                              className="w-8 h-10"
                            />
                            <div>
                              <span className="font-bold text-slate-800 block leading-tight">
                                {stu.student_name}
                              </span>
                              <span className="font-mono text-[10px] text-slate-500 block">
                                {stu.roll_number}
                              </span>
                              {stu.prn && (
                                <span className="font-mono text-[10px] text-slate-400 block">
                                  ERP/PRN: {stu.prn}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {filteredAssignments.map((a) => {
                          const cell = cwMap[a.id];
                          if (!cell) {
                            return (
                              <td
                                key={a.id}
                                className="py-2.5 px-3 border-r border-slate-200 text-slate-300 text-[11px]"
                              >
                                N/A
                              </td>
                            );
                          }
                          const hasFiles = cell.files && cell.files.length > 0;
                          return (
                            <td
                              key={a.id}
                              className="py-2.5 px-3 border-r border-slate-200 align-top"
                            >
                              <div className="space-y-1">
                                {hasFiles ? (
                                  cell.files.map((f) => (
                                    <button
                                      key={f.id}
                                      type="button"
                                      onClick={() => setViewingFile(f)}
                                      className="inline-flex items-center gap-1 text-blue-700 hover:underline font-semibold text-[11px]"
                                    >
                                      <FileText className="w-3 h-3 text-rose-600 shrink-0" />
                                      <span className="truncate max-w-[115px]">{f.original_name}</span>
                                      <Eye className="w-3 h-3 text-slate-400 shrink-0" />
                                    </button>
                                  ))
                                ) : (
                                  <span className="text-[11px] text-slate-400 italic block">
                                    Not uploaded
                                  </span>
                                )}

                                <div className="flex items-center justify-between gap-1 pt-0.5">
                                  {cell.marks_obtained !== null &&
                                  cell.marks_obtained !== undefined ? (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-mono font-bold text-[10px]">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                      {cell.marks_obtained}/{cell.max_marks}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-amber-700 font-semibold">
                                      Unmarked
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleSelectSection(a.id)}
                                    className="text-[10px] font-bold text-indigo-600 hover:underline"
                                  >
                                    Mark
                                  </button>
                                </div>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <DocumentViewerModal
        isOpen={!!viewingFile}
        onClose={() => setViewingFile(null)}
        file={viewingFile}
      />
    </div>
  );
};

export default Grading;
