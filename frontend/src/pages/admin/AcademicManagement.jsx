import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import Modal from '../../components/common/Modal';
import {
  BookOpen,
  Plus,
  Building,
  GraduationCap,
  Layers,
  BookMarked,
  Link2,
  Trash2,
  AlertCircle
} from 'lucide-react';

const AcademicManagement = () => {
  const [activeTab, setActiveTab] = useState('departments');
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teacherAssignments, setTeacherAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({});

  const fetchAllAcademicData = async () => {
    try {
      setLoading(true);
      const [dRes, coRes, clRes, sRes, taRes, tRes] = await Promise.all([
        api.get('/admin/departments'),
        api.get('/admin/courses'),
        api.get('/admin/classes'),
        api.get('/admin/subjects'),
        api.get('/admin/teacher-assignments'),
        api.get('/admin/users?role=teacher')
      ]);
      setDepartments(dRes.data || []);
      setCourses(coRes.data || []);
      setClasses(clRes.data || []);
      setSubjects(sRes.data || []);
      setTeacherAssignments(taRes.data || []);
      setTeachers(tRes.data || []);
    } catch (err) {
      console.error('Failed to load academic data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllAcademicData();
  }, []);

  const openAddModal = () => {
    setFormError('');
    if (activeTab === 'departments') {
      setFormData({ name: '', code: '', description: '' });
    } else if (activeTab === 'courses') {
      setFormData({ department_id: departments[0]?.id || '', name: '', code: '', duration_years: 4 });
    } else if (activeTab === 'classes') {
      setFormData({ department_id: departments[0]?.id || '', name: '', academic_year: '2025-2026', semester: 1, division: 'A' });
    } else if (activeTab === 'subjects') {
      setFormData({ department_id: departments[0]?.id || '', name: '', code: '', semester: 1, credits: 3 });
    } else if (activeTab === 'teacher_assignments') {
      const firstTeacherProfileId = teachers[0]?.teacher_profile?.id || '';
      setFormData({
        teacher_id: firstTeacherProfileId,
        subject_id: subjects[0]?.id || '',
        class_id: classes[0]?.id || '',
        academic_year: '2025-2026'
      });
    }
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      if (activeTab === 'departments') {
        await api.post('/admin/departments', formData);
      } else if (activeTab === 'courses') {
        await api.post('/admin/courses', formData);
      } else if (activeTab === 'classes') {
        await api.post('/admin/classes', formData);
      } else if (activeTab === 'subjects') {
        await api.post('/admin/subjects', formData);
      } else if (activeTab === 'teacher_assignments') {
        await api.post('/admin/teacher-assignments', formData);
      }
      setIsModalOpen(false);
      fetchAllAcademicData();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to create record');
    }
  };

  const handleDeleteAssignment = async (id) => {
    if (!window.confirm('Remove this teacher-subject allocation?')) return;
    try {
      await api.delete(`/admin/teacher-assignments/${id}`);
      setTeacherAssignments((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      alert('Failed to delete assignment');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">Academic Structure & Allocations</h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure departments, courses, classes, curriculum subjects, and teacher lecture assignments.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-semibold text-xs shadow-md shadow-indigo-500/20 flex items-center gap-2 transition"
        >
          <Plus className="w-4 h-4" />
          Add {activeTab.slice(0, -1)}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-1 text-xs font-semibold">
        {[
          { id: 'departments', label: 'Departments', icon: Building, count: departments.length },
          { id: 'courses', label: 'Degree Courses', icon: GraduationCap, count: courses.length },
          { id: 'classes', label: 'Classes & Divisions', icon: Layers, count: classes.length },
          { id: 'subjects', label: 'Subjects', icon: BookMarked, count: subjects.length },
          { id: 'teacher_assignments', label: 'Teacher Allocations', icon: Link2, count: teacherAssignments.length },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl transition whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-b-2 border-indigo-600 text-indigo-600 bg-indigo-50/50'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-slate-200/70 text-[10px] text-slate-600">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      {loading ? (
        <div className="p-12 text-center">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      ) : (
        <div>
          {/* Departments */}
          {activeTab === 'departments' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {departments.map((d) => (
                <div key={d.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-md font-mono text-xs font-bold">
                      {d.code}
                    </span>
                    <Building className="w-4 h-4 text-slate-400" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">{d.name}</h3>
                  <p className="text-xs text-slate-500 mt-1">{d.description || 'No description provided'}</p>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{d.classes_count} Classes</span>
                    <span>{d.subjects_count} Subjects</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Courses */}
          {activeTab === 'courses' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {courses.map((c) => (
                <div key={c.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                  <span className="text-[10px] font-bold uppercase text-indigo-600">{c.department_name}</span>
                  <h3 className="font-bold text-slate-800 text-sm mt-1">{c.name}</h3>
                  <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                    <span>Code: <strong className="text-slate-700">{c.code}</strong></span>
                    <span>Duration: <strong className="text-slate-700">{c.duration_years} Years</strong></span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Classes */}
          {activeTab === 'classes' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {classes.map((cl) => (
                <div key={cl.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-purple-600">{cl.department_name}</span>
                      <h3 className="font-bold text-slate-800 text-sm mt-0.5">{cl.name}</h3>
                    </div>
                    <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded-md text-[10px] font-bold">
                      Sem {cl.semester} • Div {cl.division}
                    </span>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Academic Year: {cl.academic_year}</span>
                    <strong className="text-indigo-600">{cl.student_count} Students</strong>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Subjects */}
          {activeTab === 'subjects' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Subject Name</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Semester</th>
                    <th className="py-3 px-4">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-slate-800">{s.name}</td>
                      <td className="py-3 px-4 font-mono font-medium text-indigo-600">{s.code}</td>
                      <td className="py-3 px-4 text-slate-600">{s.department_name}</td>
                      <td className="py-3 px-4 text-slate-600">Semester {s.semester}</td>
                      <td className="py-3 px-4 font-semibold text-slate-700">{s.credits} Credits</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Teacher Allocations */}
          {activeTab === 'teacher_assignments' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Teacher</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Allocated Class</th>
                    <th className="py-3 px-4">Academic Year</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teacherAssignments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-slate-800">{a.teacher_name}</td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-800">{a.subject_name}</span>
                        <span className="block text-[11px] text-slate-400 font-mono">{a.subject_code}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{a.class_name}</td>
                      <td className="py-3 px-4 text-slate-500">{a.academic_year}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteAssignment(a.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Remove Allocation"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Dynamic Creation Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={`Add New ${activeTab.replace('_', ' ').slice(0, -1).toUpperCase()}`}
      >
        {formError && (
          <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
          {activeTab === 'departments' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mechanical Engineering"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MECH"
                  value={formData.code || ''}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl uppercase font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Department details..."
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </>
          )}

          {activeTab === 'classes' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Class Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CSE 4th Year - Div A"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    value={formData.semester || 1}
                    onChange={(e) => setFormData({ ...formData, semester: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Division</label>
                  <input
                    type="text"
                    value={formData.division || 'A'}
                    onChange={(e) => setFormData({ ...formData, division: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl uppercase"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={formData.department_id || ''}
                  onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {activeTab === 'subjects' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Machine Learning & AI"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subject Code</label>
                  <input
                    type="text"
                    required
                    placeholder="CS505"
                    value={formData.code || ''}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Semester</label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    value={formData.semester || 1}
                    onChange={(e) => setFormData({ ...formData, semester: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Credits</label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={formData.credits || 3}
                    onChange={(e) => setFormData({ ...formData, credits: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={formData.department_id || ''}
                  onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {activeTab === 'teacher_assignments' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Faculty Member</label>
                <select
                  value={formData.teacher_id || ''}
                  onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.teacher_profile?.id}>
                      {t.full_name} ({t.teacher_profile?.employee_id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Subject</label>
                <select
                  value={formData.subject_id || ''}
                  onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Class / Division</label>
                <select
                  value={formData.class_id || ''}
                  onChange={(e) => setFormData({ ...formData, class_id: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Sem {c.semester})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-xl hover:bg-slate-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-sm"
            >
              Save Record
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AcademicManagement;
