import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import Modal from '../../components/common/Modal';
import {
  FileText,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building,
  Calendar,
  Pencil,
  Trash2,
  Download,
  Printer,
  Bell,
  CreditCard,
  Layers
} from 'lucide-react';

const FeeManagement = () => {
  const [structures, setStructures] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  
  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    academic_year: '2025-2026',
    year_level: 'Third Year (TE)',
    category: 'Open / General',
    department_id: '',
    tuition_fee: '',
    development_fee: '',
    exam_fee: '',
    other_fee: '',
    due_date: '',
    description: '',
    bank_account_details: 'A/C Name: Mayur Demo Clg Academic Fund\nBank: State Bank of India\nA/C No: 384910482910\nIFSC: SBIN0004523\nBranch: Main Campus',
    notify_students: true,
    is_active: true
  });
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fetchFeeStructures = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedDept) params.append('department_id', selectedDept);
      if (selectedCategory) params.append('category', selectedCategory);

      const res = await api.get(`/admin/fee-structures?${params.toString()}`);
      setStructures(res.data || []);
    } catch (err) {
      console.error('Failed to load fee structures', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeeStructures();
  }, [selectedDept, selectedCategory]);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await api.get('/admin/departments');
        setDepartments(res.data || []);
      } catch (err) {
        console.error('Failed to load departments', err);
      }
    };
    fetchDepartments();
  }, []);

  const totalCalculated =
    (parseFloat(formData.tuition_fee) || 0) +
    (parseFloat(formData.development_fee) || 0) +
    (parseFloat(formData.exam_fee) || 0) +
    (parseFloat(formData.other_fee) || 0);

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormData({
      title: '',
      academic_year: '2025-2026',
      year_level: 'Third Year (TE)',
      category: 'Open / General',
      department_id: departments[0]?.id || '',
      tuition_fee: '85000',
      development_fee: '12500',
      exam_fee: '3500',
      other_fee: '4000',
      due_date: '',
      description: 'Annual institutional fee approved by Shikshan Shulka Samiti (FRA) for AY 2025-2026.',
      bank_account_details: 'A/C Name: Mayur Demo Clg Academic Fund\nBank: State Bank of India\nA/C No: 384910482910\nIFSC: SBIN0004523\nBranch: Main Campus',
      notify_students: true,
      is_active: true
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (fee) => {
    setEditingId(fee.id);
    setFormData({
      title: fee.title || '',
      academic_year: fee.academic_year || '2025-2026',
      year_level: fee.year_level || 'Third Year (TE)',
      category: fee.category || 'Open / General',
      department_id: fee.department_id || '',
      tuition_fee: fee.tuition_fee?.toString() || '0',
      development_fee: fee.development_fee?.toString() || '0',
      exam_fee: fee.exam_fee?.toString() || '0',
      other_fee: fee.other_fee?.toString() || '0',
      due_date: fee.due_date ? new Date(fee.due_date).toISOString().slice(0, 16) : '',
      description: fee.description || '',
      bank_account_details: fee.bank_account_details || '',
      notify_students: false,
      is_active: fee.is_active !== undefined ? fee.is_active : true
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.title.trim()) {
      setFormError('Please enter a descriptive title for this fee structure.');
      return;
    }

    try {
      setIsSaving(true);
      const payload = {
        ...formData,
        tuition_fee: parseFloat(formData.tuition_fee) || 0,
        development_fee: parseFloat(formData.development_fee) || 0,
        exam_fee: parseFloat(formData.exam_fee) || 0,
        other_fee: parseFloat(formData.other_fee) || 0,
        due_date: formData.due_date ? new Date(formData.due_date).toISOString() : null,
        department_id: formData.department_id || null
      };

      if (editingId) {
        await api.put(`/admin/fee-structures/${editingId}`, payload);
      } else {
        await api.post('/admin/fee-structures', payload);
      }

      setIsModalOpen(false);
      fetchFeeStructures();
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to save fee structure');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete the fee structure "${title}"?`)) {
      return;
    }
    try {
      await api.delete(`/admin/fee-structures/${id}`);
      fetchFeeStructures();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete fee structure');
    }
  };

  const handlePrint = (fee) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>${fee.title} - Official Fee Slip</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #1e293b; }
            .header { text-align: center; border-bottom: 2px solid #0b5394; padding-bottom: 15px; margin-bottom: 25px; }
            .title { font-size: 20px; font-weight: bold; color: #0b5394; margin: 0; }
            .sub { font-size: 13px; color: #64748b; margin-top: 5px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px 14px; text-align: left; font-size: 13px; }
            th { background-color: #f1f5f9; font-weight: 700; }
            .total-row { font-weight: bold; background-color: #eff6ff; font-size: 15px; }
            .bank-box { margin-top: 30px; padding: 15px; background: #f8fafc; border: 1px dashed #94a3b8; border-radius: 6px; font-size: 12px; }
            .footer { margin-top: 40px; font-size: 11px; text-align: center; color: #94a3b8; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="title">MAYUR DEMO COLLEGE</h1>
            <p class="sub">Official Approved Fee Structure • Academic Year ${fee.academic_year}</p>
          </div>
          <h3>${fee.title}</h3>
          <p><strong>Department:</strong> ${fee.department_name} | <strong>Level:</strong> ${fee.year_level} | <strong>Category:</strong> ${fee.category}</p>
          <table>
            <thead>
              <tr><th>Fee Component Description</th><th style="text-align: right;">Amount (INR)</th></tr>
            </thead>
            <tbody>
              <tr><td>Tuition Fee (Approved by FRA)</td><td style="text-align: right;">₹ ${fee.tuition_fee.toLocaleString('en-IN')}</td></tr>
              <tr><td>Development Fee</td><td style="text-align: right;">₹ ${fee.development_fee.toLocaleString('en-IN')}</td></tr>
              <tr><td>University Examination & Assessment Fee</td><td style="text-align: right;">₹ ${fee.exam_fee.toLocaleString('en-IN')}</td></tr>
              <tr><td>Other Fees (Library, Laboratory, Gymkhana, Internet)</td><td style="text-align: right;">₹ ${fee.other_fee.toLocaleString('en-IN')}</td></tr>
              <tr class="total-row"><td>TOTAL PAYABLE AMOUNT</td><td style="text-align: right;">₹ ${fee.total_amount.toLocaleString('en-IN')}</td></tr>
            </tbody>
          </table>
          <div class="bank-box">
            <strong>Payment & Bank Transfer Details:</strong>
            <pre style="font-family: inherit; margin-top: 5px;">${fee.bank_account_details || 'Contact Accounts Section for payment gateway details.'}</pre>
          </div>
          <div class="footer">Generated on ${new Date().toLocaleDateString()} from College Academic Management System</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const filteredStructures = structures.filter((s) => {
    const term = searchTerm.toLowerCase();
    return (
      s.title?.toLowerCase().includes(term) ||
      s.department_name?.toLowerCase().includes(term) ||
      s.category?.toLowerCase().includes(term) ||
      s.year_level?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans pb-12">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-indigo-600" />
            Institutional Fee Structures
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure, manage, and post official academic fee schedules by Department, Category, and Year Level.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-bold text-xs shadow-md shadow-indigo-500/20 flex items-center gap-2 transition"
        >
          <Plus className="w-4 h-4" />
          Post New Fee Structure
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500 font-medium">Published Fee Structures</p>
          <p className="text-2xl font-black text-slate-800 mt-1">{structures.length}</p>
          <span className="text-[10px] text-emerald-600 font-semibold">Active Schedules</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500 font-medium">General Category Average</p>
          <p className="text-xl font-black text-indigo-700 mt-1">
            ₹
            {structures.filter(s => s.category?.includes('Open') || s.category?.includes('General')).length > 0
              ? (structures.filter(s => s.category?.includes('Open') || s.category?.includes('General')).reduce((acc, curr) => acc + curr.total_amount, 0) / structures.filter(s => s.category?.includes('Open') || s.category?.includes('General')).length).toLocaleString('en-IN', { maximumFractionDigits: 0 })
              : '0'}
          </p>
          <span className="text-[10px] text-slate-400">Annual Tuition & Dev</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500 font-medium">Reserved Category Average</p>
          <p className="text-xl font-black text-purple-700 mt-1">
            ₹
            {structures.filter(s => !s.category?.includes('Open') && !s.category?.includes('General')).length > 0
              ? (structures.filter(s => !s.category?.includes('Open') && !s.category?.includes('General')).reduce((acc, curr) => acc + curr.total_amount, 0) / structures.filter(s => !s.category?.includes('Open') && !s.category?.includes('General')).length).toLocaleString('en-IN', { maximumFractionDigits: 0 })
              : '0'}
          </p>
          <span className="text-[10px] text-purple-600 font-semibold">50% MahaDBT Concession</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs text-slate-500 font-medium">Academic Session</p>
          <p className="text-xl font-black text-slate-800 mt-1">2025-2026</p>
          <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> FRA Compliant
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Department Filter */}
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Categories</option>
            <option value="Open / General">Open / General</option>
            <option value="OBC / EWS">OBC / EWS</option>
            <option value="SC / ST">SC / ST</option>
            <option value="TFWS / NRI">TFWS / NRI</option>
          </select>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search fee structure..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Fee Structures Grid */}
      {loading ? (
        <div className="p-12 text-center">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-slate-400 mt-2">Loading posted fee structures...</p>
        </div>
      ) : filteredStructures.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-xs">
          <CreditCard className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-700">No Fee Structures Posted Yet</h3>
          <p className="text-xs text-slate-400 mt-1">
            Click "Post New Fee Structure" to establish the tuition, development, and exam fee schedule.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStructures.map((fee) => (
            <div
              key={fee.id}
              className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between hover:shadow-md transition relative group"
            >
              <div>
                {/* Header Badge */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-mono">
                    {fee.department_code || 'ALL'} • {fee.year_level}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                    fee.category.includes('Open') ? 'bg-blue-50 text-blue-700' : 'bg-purple-50 text-purple-700'
                  }`}>
                    {fee.category}
                  </span>
                </div>

                <h3 className="font-bold text-slate-800 text-sm leading-snug">
                  {fee.title}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                  {fee.description || 'Institutional fee schedule.'}
                </p>

                {/* Total Fee Big Box */}
                <div className="mt-4 p-3 bg-gradient-to-br from-indigo-50/70 to-blue-50/50 rounded-2xl border border-indigo-100 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-indigo-600 block">Total Payable Fee</span>
                    <span className="text-2xl font-black text-indigo-900 tracking-tight font-mono">
                      ₹ {fee.total_amount?.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="text-right text-[10px] text-slate-500 font-mono">
                    <span>AY {fee.academic_year}</span>
                  </div>
                </div>

                {/* Breakdown List */}
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  <div className="py-1.5 flex items-center justify-between text-slate-600">
                    <span className="text-[11px]">Tuition Fee</span>
                    <span className="font-mono font-semibold">₹ {fee.tuition_fee?.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="py-1.5 flex items-center justify-between text-slate-600">
                    <span className="text-[11px]">Development Fee</span>
                    <span className="font-mono font-semibold">₹ {fee.development_fee?.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="py-1.5 flex items-center justify-between text-slate-600">
                    <span className="text-[11px]">University Exam Fee</span>
                    <span className="font-mono font-semibold">₹ {fee.exam_fee?.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="py-1.5 flex items-center justify-between text-slate-600">
                    <span className="text-[11px]">Library & Other Amenities</span>
                    <span className="font-mono font-semibold">₹ {fee.other_fee?.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Due Date */}
                {fee.due_date && (
                  <p className="text-[11px] text-amber-700 font-medium mt-2 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Due by {new Date(fee.due_date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handlePrint(fee)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
                  title="Print official fee slip"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Slip
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(fee)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                    title="Edit Fee Structure"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(fee.id, fee.title)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                    title="Delete Fee Structure"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Post / Edit Fee Structure Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Edit Fee Structure' : 'Post Institutional Fee Structure'}
        maxWidth="max-w-2xl"
      >
        {formError && (
          <div className="mb-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
          
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Fee Structure Title</label>
            <input
              type="text"
              required
              placeholder="e.g. B.Tech Computer Engineering - Final Year (BE) Fee Structure 2025-26"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
              <select
                value={formData.academic_year}
                onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              >
                <option value="2025-2026">2025-2026</option>
                <option value="2026-2027">2026-2027</option>
                <option value="2024-2025">2024-2025</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Year / Class Level</label>
              <select
                value={formData.year_level}
                onChange={(e) => setFormData({ ...formData, year_level: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              >
                <option value="First Year (FE)">First Year (FE)</option>
                <option value="Second Year (SE)">Second Year (SE)</option>
                <option value="Third Year (TE)">Third Year (TE)</option>
                <option value="Final Year (BE)">Final Year (BE)</option>
                <option value="Direct Second Year (DSE)">Direct Second Year (DSE)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Admission Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Open / General">Open / General</option>
                <option value="OBC / EWS">OBC / EWS</option>
                <option value="SC / ST">SC / ST</option>
                <option value="TFWS / NRI">TFWS / NRI</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Applicable Department</label>
            <select
              value={formData.department_id}
              onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Departments (College-wide)</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>

          {/* Fee Components Inputs */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
            <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-600" />
              Fee Component Breakdown (INR)
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Tuition Fee (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  required
                  placeholder="85000"
                  value={formData.tuition_fee}
                  onChange={(e) => setFormData({ ...formData, tuition_fee: e.target.value })}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Development Fee (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  placeholder="12500"
                  value={formData.development_fee}
                  onChange={(e) => setFormData({ ...formData, development_fee: e.target.value })}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Exam Fee (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  placeholder="3500"
                  value={formData.exam_fee}
                  onChange={(e) => setFormData({ ...formData, exam_fee: e.target.value })}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Other / Library (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  placeholder="4000"
                  value={formData.other_fee}
                  onChange={(e) => setFormData({ ...formData, other_fee: e.target.value })}
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl font-mono font-bold text-sm"
                />
              </div>
            </div>

            {/* Total Auto Calculated Display */}
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-700 text-xs">Total Calculated Fee:</span>
              <span className="font-mono font-black text-indigo-700 text-lg">
                ₹ {totalCalculated.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Due Date (Optional)</label>
              <input
                type="datetime-local"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Guidelines & Circular Details</label>
              <input
                type="text"
                placeholder="Approved as per FRA circular..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Official College Bank Account Details</label>
            <textarea
              rows={3}
              placeholder="Account Name, Bank, Account Number, IFSC, Branch..."
              value={formData.bank_account_details}
              onChange={(e) => setFormData({ ...formData, bank_account_details: e.target.value })}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {!editingId && (
            <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl flex items-center gap-2">
              <input
                type="checkbox"
                id="notifyStudents"
                checked={formData.notify_students}
                onChange={(e) => setFormData({ ...formData, notify_students: e.target.checked })}
                className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
              />
              <label htmlFor="notifyStudents" className="text-xs font-semibold text-indigo-900 cursor-pointer flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-indigo-600" />
                Notify affected students via in-app notification upon publishing
              </label>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-xs transition disabled:opacity-50"
            >
              {isSaving ? 'Posting...' : editingId ? 'Save Changes' : 'Post Fee Structure'}
            </button>
          </div>
        </form>
      </Modal>

    </div>
  );
};

export default FeeManagement;
