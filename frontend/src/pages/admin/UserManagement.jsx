import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import Modal from '../../components/common/Modal';
import {
  Users,
  UserPlus,
  Search,
  CheckCircle,
  XCircle,
  Trash2,
  Filter,
  AlertCircle,
  FileSpreadsheet,
  Plus,
  Copy,
  Check,
  Upload,
  RefreshCw
} from 'lucide-react';

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Single user modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    full_name: '',
    email: '',
    password: 'College@123',
    role: 'student',
    roll_number: '',
    employee_id: '',
    department_id: '',
    class_id: '',
  });
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Batch user modal state
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [batchMode, setBatchMode] = useState('table'); // 'table' or 'csv'
  const [batchRows, setBatchRows] = useState([
    { full_name: '', email: '', role: 'student', department_id: '', roll_number: '', password: 'College@123' },
    { full_name: '', email: '', role: 'student', department_id: '', roll_number: '', password: 'College@123' },
    { full_name: '', email: '', role: 'teacher', department_id: '', employee_id: '', password: 'College@123' },
  ]);
  const [csvText, setCsvText] = useState('');
  const [batchError, setBatchError] = useState('');
  const [batchResult, setBatchResult] = useState(null);
  const [isBatchSaving, setIsBatchSaving] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState(false);

  const [departments, setDepartments] = useState([]);
  const [classes, setClasses] = useState([]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const url = roleFilter === 'all' ? '/admin/users' : `/admin/users?role=${roleFilter}`;
      const res = await api.get(url);
      setUsers(res.data);
    } catch (err) {
      console.error('Failed to fetch users', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const [dRes, cRes] = await Promise.all([
          api.get('/admin/departments'),
          api.get('/admin/classes')
        ]);
        setDepartments(dRes.data || []);
        setClasses(cRes.data || []);
        if (dRes.data.length > 0) {
          setNewUser((prev) => ({
            ...prev,
            department_id: dRes.data[0].id,
            class_id: cRes.data[0]?.id || ''
          }));
          setBatchRows((prev) =>
            prev.map((r) => ({ ...r, department_id: r.department_id || dRes.data[0].id }))
          );
        }
      } catch (err) {
        console.error('Meta load failed', err);
      }
    };
    fetchMeta();
  }, []);

  const handleToggleStatus = async (userId) => {
    try {
      const res = await api.patch(`/admin/users/${userId}/toggle-status`);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, is_active: res.data.is_active } : u))
      );
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to toggle status');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user account? This action cannot be undone.')) return;
    try {
      await api.delete(`/admin/users/${userId}`);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete user');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFormError('');
    setIsSaving(true);
    try {
      await api.post('/admin/users', newUser);
      setIsModalOpen(false);
      fetchUsers();
      setNewUser({
        full_name: '',
        email: '',
        password: 'College@123',
        role: 'student',
        roll_number: '',
        employee_id: '',
        department_id: departments[0]?.id || '',
        class_id: classes[0]?.id || '',
      });
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to create user account');
    } finally {
      setIsSaving(false);
    }
  };

  // Batch Row Management
  const handleAddBatchRow = (count = 1) => {
    const newItems = Array.from({ length: count }, () => ({
      full_name: '',
      email: '',
      role: 'student',
      department_id: departments[0]?.id || '',
      roll_number: '',
      employee_id: '',
      password: 'College@123'
    }));
    setBatchRows([...batchRows, ...newItems]);
  };

  const handleRemoveBatchRow = (index) => {
    setBatchRows(batchRows.filter((_, idx) => idx !== index));
  };

  const handleBatchRowChange = (index, field, value) => {
    const updated = [...batchRows];
    updated[index][field] = value;
    setBatchRows(updated);
  };

  const parseCsvToTable = () => {
    setBatchError('');
    if (!csvText.trim()) {
      setBatchError('Please paste CSV or comma-separated lines first.');
      return;
    }
    const lines = csvText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
    const parsed = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Skip header if present
      if (i === 0 && line.toLowerCase().includes('email') && line.toLowerCase().includes('name')) {
        continue;
      }
      const parts = line.split(',').map((p) => p.trim());
      if (parts.length >= 2) {
        const full_name = parts[0] || '';
        const email = parts[1] || '';
        const role = ['student', 'teacher', 'admin'].includes(parts[2]?.toLowerCase())
          ? parts[2].toLowerCase()
          : 'student';
        const deptStr = parts[3] || '';
        const idStr = parts[4] || '';
        const password = parts[5] || 'College@123';

        // Match department if possible
        const matchedDept = departments.find(
          (d) =>
            d.code.toLowerCase() === deptStr.toLowerCase() ||
            d.name.toLowerCase().includes(deptStr.toLowerCase())
        );

        parsed.push({
          full_name,
          email,
          role,
          department_id: matchedDept ? matchedDept.id : departments[0]?.id || '',
          roll_number: role === 'student' ? idStr : '',
          employee_id: role === 'teacher' ? idStr : '',
          password
        });
      }
    }

    if (parsed.length === 0) {
      setBatchError('No valid rows could be parsed. Expected format: Full Name, Email, Role, Department, Roll/Emp ID, Password');
      return;
    }

    setBatchRows(parsed);
    setBatchMode('table');
  };

  const handleBatchSubmit = async () => {
    setBatchError('');
    setBatchResult(null);

    // Validate rows
    const validRows = batchRows.filter((r) => r.full_name.trim() && r.email.trim());
    if (validRows.length === 0) {
      setBatchError('Please fill out at least one valid user row with both Full Name and Email.');
      return;
    }

    setIsBatchSaving(true);
    try {
      const res = await api.post('/admin/users/batch', { users: validRows });
      setBatchResult(res.data);
      fetchUsers();
      if (res.data.created_count > 0 && (!res.data.errors || res.data.errors.length === 0)) {
        setTimeout(() => {
          setIsBatchModalOpen(false);
          setBatchResult(null);
          setBatchRows([
            { full_name: '', email: '', role: 'student', department_id: departments[0]?.id || '', roll_number: '', password: 'College@123' },
            { full_name: '', email: '', role: 'teacher', department_id: departments[0]?.id || '', employee_id: '', password: 'College@123' }
          ]);
        }, 1800);
      }
    } catch (err) {
      setBatchError(err.response?.data?.error || 'Failed to execute batch creation.');
      if (err.response?.data?.errors) {
        setBatchResult(err.response.data);
      }
    } finally {
      setIsBatchSaving(false);
    }
  };

  const sampleCsvTemplate = `Full Name, Email, Role, Department, Roll or Emp ID, Password
Aarav Patil, aarav.p@college.edu, student, COMP, CSE-2023-101, College@123
Sneha Kulkarni, sneha.k@college.edu, student, IT, IT-2023-102, College@123
Dr. Rajesh Sharma, rajesh.s@college.edu, teacher, COMP, EMP-205, College@123
Ananya Deshmukh, ananya.d@college.edu, student, EXTC, EXTC-2023-103, College@123`;

  const copyTemplateToClipboard = () => {
    navigator.clipboard.writeText(sampleCsvTemplate);
    setCopiedTemplate(true);
    setTimeout(() => setCopiedTemplate(false), 2000);
  };

  const filteredUsers = users.filter((u) => {
    const term = searchTerm.toLowerCase();
    const matchName = u.full_name?.toLowerCase().includes(term);
    const matchEmail = u.email?.toLowerCase().includes(term);
    return matchName || matchEmail;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">User & Account Management</h1>
          <p className="text-xs text-slate-500 mt-1">
            Provision, manage, deactivate, and batch-create student and faculty accounts.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Batch Add Button */}
          <button
            onClick={() => {
              setBatchError('');
              setBatchResult(null);
              setIsBatchModalOpen(true);
            }}
            className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl font-semibold text-xs shadow-md shadow-emerald-500/20 flex items-center gap-2 transition"
          >
            <Users className="w-4 h-4" />
            Add Multiple Users (Batch)
          </button>

          {/* Single Add Button */}
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-semibold text-xs shadow-md shadow-indigo-500/20 flex items-center gap-2 transition"
          >
            <UserPlus className="w-4 h-4" />
            Add New User
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Role tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-full sm:w-auto overflow-x-auto">
          {['all', 'student', 'teacher', 'admin'].map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition shrink-0 ${
                roleFilter === r
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r === 'all' ? 'All Roles' : `${r}s`}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-xs text-slate-500 mt-3">Loading users...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            No users found matching your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">ID / Roll No</th>
                  <th className="py-3.5 px-4">Department / Class</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const rollOrEmp =
                    u.student_profile?.roll_number ||
                    u.teacher_profile?.employee_id ||
                    'N/A';
                  const deptOrClass =
                    u.student_profile?.class_name ||
                    u.teacher_profile?.department_name ||
                    u.department_name ||
                    'General';

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
                            {u.full_name?.charAt(0) || 'U'}
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-sm">{u.full_name}</p>
                            <p className="text-slate-400 text-[11px]">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full font-semibold capitalize text-[10px] ${
                            u.role === 'admin'
                              ? 'bg-purple-100 text-purple-700'
                              : u.role === 'teacher'
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-medium text-slate-700">{rollOrEmp}</td>
                      <td className="py-3.5 px-4 text-slate-600">{deptOrClass}</td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleToggleStatus(u.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold text-[10px] transition ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          {u.is_active ? (
                            <>
                              <CheckCircle className="w-3 h-3" /> Active
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3" /> Deactivated
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleDeleteUser(u.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Delete User"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Single Add User Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create New User Account"
      >
        {formError && (
          <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Account Role</label>
            <div className="grid grid-cols-3 gap-2">
              {['student', 'teacher', 'admin'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setNewUser({ ...newUser, role: r })}
                  className={`py-2 rounded-xl capitalize font-semibold transition border ${
                    newUser.role === r
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                placeholder="Full Name"
                value={newUser.full_name}
                onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                placeholder="email@college.edu"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Initial Password</label>
            <input
              type="text"
              required
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          {newUser.role === 'student' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Roll Number</label>
                <input
                  type="text"
                  placeholder="e.g. CSE-2023-50"
                  value={newUser.roll_number}
                  onChange={(e) => setNewUser({ ...newUser, roll_number: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assign Class</label>
                <select
                  value={newUser.class_id}
                  onChange={(e) => setNewUser({ ...newUser, class_id: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {newUser.role === 'teacher' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Faculty / Employee ID</label>
              <input
                type="text"
                placeholder="e.g. EMP-105"
                value={newUser.employee_id}
                onChange={(e) => setNewUser({ ...newUser, employee_id: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          )}

          {departments.length > 0 && newUser.role !== 'admin' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={newUser.department_id}
                onChange={(e) => setNewUser({ ...newUser, department_id: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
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
              disabled={isSaving}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-sm disabled:opacity-50"
            >
              {isSaving ? 'Creating...' : 'Save User Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Batch Add Multiple Users Modal */}
      {isBatchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-indigo-50/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-800">Batch Add Multiple Users</h2>
                  <p className="text-xs text-slate-500">Quickly provision student and teacher accounts in bulk.</p>
                </div>
              </div>

              {/* Mode switch */}
              <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setBatchMode('table')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    batchMode === 'table' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Spreadsheet Grid
                </button>
                <button
                  type="button"
                  onClick={() => setBatchMode('csv')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    batchMode === 'csv' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Quick CSV Paste
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-5 flex-1 overflow-y-auto space-y-4 text-xs">
              {/* Error Alert */}
              {batchError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{batchError}</span>
                </div>
              )}

              {/* Result Summary Banner */}
              {batchResult && (
                <div className="space-y-2">
                  {batchResult.created_count > 0 && (
                    <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl flex items-center gap-2 font-semibold">
                      <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>{batchResult.created_count} user accounts were created successfully!</span>
                    </div>
                  )}

                  {batchResult.errors && batchResult.errors.length > 0 && (
                    <div className="p-3 bg-amber-50 text-amber-900 border border-amber-200 rounded-xl space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-amber-600" />
                        <span>{batchResult.errors.length} item(s) skipped:</span>
                      </div>
                      <ul className="list-disc pl-5 text-[11px] space-y-0.5 text-amber-800 max-h-24 overflow-y-auto">
                        {batchResult.errors.map((err, i) => (
                          <li key={i}>
                            Row {err.row} ({err.email || 'No Email'}): {err.error}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 1: SPREADSHEET GRID */}
              {batchMode === 'table' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-slate-600 font-medium">
                      Enter account details below. Empty rows will be ignored automatically.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddBatchRow(1)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold flex items-center gap-1 transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Row
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddBatchRow(5)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold flex items-center gap-1 transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> +5 Rows
                      </button>
                      <button
                        type="button"
                        onClick={() => setBatchRows([])}
                        className="px-3 py-1.5 text-rose-600 hover:bg-rose-50 rounded-lg font-semibold transition"
                      >
                        Clear Table
                      </button>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded-2xl overflow-x-auto shadow-xs">
                    <table className="w-full text-left text-xs min-w-[750px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold text-[11px]">
                        <tr>
                          <th className="py-2.5 px-3 w-10 text-center">#</th>
                          <th className="py-2.5 px-3">Full Name *</th>
                          <th className="py-2.5 px-3">Email *</th>
                          <th className="py-2.5 px-3 w-28">Role</th>
                          <th className="py-2.5 px-3 w-36">Department</th>
                          <th className="py-2.5 px-3 w-32">Roll / Emp ID</th>
                          <th className="py-2.5 px-3 w-32">Initial Password</th>
                          <th className="py-2.5 px-2 w-10 text-center"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {batchRows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/70">
                            <td className="py-2 px-3 text-center text-slate-400 font-mono text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                placeholder="Student or Faculty Name"
                                value={row.full_name}
                                onChange={(e) => handleBatchRowChange(idx, 'full_name', e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-1 focus:ring-indigo-500"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="email"
                                placeholder="user@college.edu"
                                value={row.email}
                                onChange={(e) => handleBatchRowChange(idx, 'email', e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-1 focus:ring-indigo-500"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={row.role}
                                onChange={(e) => handleBatchRowChange(idx, 'role', e.target.value)}
                                className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg capitalize"
                              >
                                <option value="student">Student</option>
                                <option value="teacher">Teacher</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={row.department_id}
                                onChange={(e) => handleBatchRowChange(idx, 'department_id', e.target.value)}
                                className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                              >
                                <option value="">Select Dept</option>
                                {departments.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.code}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                placeholder={row.role === 'teacher' ? 'EMP-101' : 'CSE-2023-01'}
                                value={row.role === 'teacher' ? row.employee_id || '' : row.roll_number || ''}
                                onChange={(e) => {
                                  if (row.role === 'teacher') {
                                    handleBatchRowChange(idx, 'employee_id', e.target.value);
                                  } else {
                                    handleBatchRowChange(idx, 'roll_number', e.target.value);
                                  }
                                }}
                                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px]"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.password}
                                onChange={(e) => handleBatchRowChange(idx, 'password', e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px]"
                              />
                            </td>
                            <td className="py-2 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveBatchRow(idx)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                                title="Remove row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: QUICK CSV PASTE */}
              {batchMode === 'csv' && (
                <div className="space-y-3">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                        CSV Template & Format
                      </span>
                      <button
                        type="button"
                        onClick={copyTemplateToClipboard}
                        className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 font-semibold text-[11px] flex items-center gap-1 transition shadow-xs"
                      >
                        {copiedTemplate ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedTemplate ? 'Copied' : 'Copy Sample Template'}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Line Format: <code>Full Name, Email, Role (student/teacher), Department (Code), Roll or Emp ID, Password</code>
                    </p>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Paste CSV or Comma-Separated Lines:
                    </label>
                    <textarea
                      rows={8}
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      placeholder={sampleCsvTemplate}
                      className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={parseCsvToTable}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-sm flex items-center gap-1.5 transition"
                    >
                      <Upload className="w-4 h-4" />
                      Parse & Review in Spreadsheet Table
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="text-slate-500 font-medium">
                {batchRows.filter((r) => r.full_name.trim() && r.email.trim()).length} user(s) ready to create
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsBatchModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl hover:bg-white font-medium text-slate-600 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isBatchSaving || batchRows.filter((r) => r.full_name.trim() && r.email.trim()).length === 0}
                  onClick={handleBatchSubmit}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl font-semibold shadow-md shadow-emerald-500/20 disabled:opacity-50 transition flex items-center gap-2"
                >
                  {isBatchSaving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Creating Users...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      Create All Users Now
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
