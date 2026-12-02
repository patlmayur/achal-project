import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import {
  CreditCard,
  Download,
  Printer,
  Calendar,
  Building,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  FileText,
  Clock,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';

const StudentFees = () => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ student: null, fee_structures: [] });
  const [selectedFee, setSelectedFee] = useState(null);

  useEffect(() => {
    fetchFees();
  }, []);

  const fetchFees = async () => {
    try {
      setLoading(true);
      const res = await api.get('/student/fees');
      setData(res.data);
      if (res.data.fee_structures && res.data.fee_structures.length > 0) {
        setSelectedFee(res.data.fee_structures[0]);
      }
    } catch (err) {
      console.error('Failed to load fee structures', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs text-slate-500 mt-4 font-medium">Loading institutional fee records...</p>
      </div>
    );
  }

  const { student, fee_structures } = data;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 print:p-0 print:m-0 print:max-w-none">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800">
              Institutional Fee Details
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Official Structure
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Review your approved tuition, examination, and laboratory fee schedules posted by college administration.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl font-semibold text-xs shadow-xs flex items-center gap-2 transition"
        >
          <Printer className="w-4 h-4 text-indigo-600" />
          Print / Save Fee Slip
        </button>
      </div>

      {/* Student Dossier Quick Banner */}
      {student && (
        <div className="bg-gradient-to-r from-[#0b5394] to-[#1e3a8a] text-white rounded-3xl p-5 sm:p-6 shadow-md shadow-blue-900/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-blue-200 font-bold">
                Student Profile
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span className="text-xs text-emerald-300 font-medium">Active Enrolled</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              {student.full_name}
            </h2>
            <p className="text-xs text-blue-100 flex items-center gap-3 flex-wrap">
              <span>Roll: <strong className="font-mono text-white">{student.roll_number || 'N/A'}</strong></span>
              <span>•</span>
              <span>PRN: <strong className="font-mono text-white">{student.prn || 'N/A'}</strong></span>
              <span>•</span>
              <span>Dept: <strong className="text-white">{student.department_name}</strong></span>
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-xs p-3 rounded-2xl border border-white/20 text-xs">
            <Calendar className="w-4 h-4 text-blue-200" />
            <div>
              <p className="text-[10px] text-blue-200 uppercase font-semibold">Academic Year</p>
              <p className="font-bold text-white">{student.academic_year || '2025-2026'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Multiple fee structures selector if more than 1 exists */}
      {fee_structures.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 print:hidden">
          <span className="text-xs font-bold text-slate-500 uppercase shrink-0">Available Schedules:</span>
          {fee_structures.map((fs) => (
            <button
              key={fs.id}
              onClick={() => setSelectedFee(fs)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition border ${selectedFee?.id === fs.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
            >
              {fs.title} ({fs.year_level || 'General'})
            </button>
          ))}
        </div>
      )}

      {/* Active Selected Fee Schedule Details */}
      {selectedFee ? (
        <div className="space-y-6">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Total Payable Amount
              </span>
              <p className="text-2xl font-extrabold text-slate-800 mt-2 font-mono">
                ₹{selectedFee.total_amount?.toLocaleString('en-IN')}
              </p>
              <span className="inline-block mt-2 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                Official Prescribed Fee
              </span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Tuition Fee Component
              </span>
              <p className="text-2xl font-extrabold text-indigo-700 mt-2 font-mono">
                ₹{selectedFee.tuition_fee?.toLocaleString('en-IN')}
              </p>
              <span className="inline-block mt-2 text-[10px] text-slate-500">
                Course instruction & faculty
              </span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Development & Labs
              </span>
              <p className="text-2xl font-extrabold text-purple-700 mt-2 font-mono">
                ₹{selectedFee.development_fee?.toLocaleString('en-IN')}
              </p>
              <span className="inline-block mt-2 text-[10px] text-slate-500">
                Campus infra & equipment
              </span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
              <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">
                Scheduled Due Date
              </span>
              <p className="text-lg font-bold text-slate-800 mt-2 flex items-center gap-1.5 font-mono">
                <Clock className="w-4 h-4 text-amber-600" />
                {selectedFee.due_date || 'Before Term End'}
              </p>
              <span className="inline-block mt-2 text-[10px] text-amber-700 font-medium">
                Category: {selectedFee.category}
              </span>
            </div>
          </div>

          {/* Breakdown Table & Official Notice */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Fee Component Breakdown (2 Cols) */}
            <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">
                    {selectedFee.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Academic Year {selectedFee.academic_year} • {selectedFee.year_level || 'All Years'}
                  </p>
                </div>
                <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full font-bold text-[10px] uppercase">
                  {selectedFee.category} Category
                </span>
              </div>

              <div className="p-5 space-y-4">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 text-left uppercase text-[10px]">
                      <th className="pb-2">Sr.</th>
                      <th className="pb-2">Fee Head / Component</th>
                      <th className="pb-2 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3 text-slate-400 font-mono">01</td>
                      <td className="py-3 font-semibold text-slate-700">Tuition Fee</td>
                      <td className="py-3 text-right font-mono font-bold text-slate-800">
                        ₹{selectedFee.tuition_fee?.toLocaleString('en-IN')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 text-slate-400 font-mono">02</td>
                      <td className="py-3 font-semibold text-slate-700">Development Fee</td>
                      <td className="py-3 text-right font-mono font-bold text-slate-800">
                        ₹{selectedFee.development_fee?.toLocaleString('en-IN')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 text-slate-400 font-mono">03</td>
                      <td className="py-3 font-semibold text-slate-700">University Examination & Evaluation Fee</td>
                      <td className="py-3 text-right font-mono font-bold text-slate-800">
                        ₹{selectedFee.exam_fee?.toLocaleString('en-IN')}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 text-slate-400 font-mono">04</td>
                      <td className="py-3 font-semibold text-slate-700">Library, Internet & Other Institutional Charges</td>
                      <td className="py-3 text-right font-mono font-bold text-slate-800">
                        ₹{selectedFee.other_fee?.toLocaleString('en-IN')}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/70 font-bold text-sm">
                      <td className="py-3 text-slate-400 font-mono"></td>
                      <td className="py-3 text-slate-900 font-extrabold uppercase">Total Prescribed Institutional Fees</td>
                      <td className="py-3 text-right font-mono font-extrabold text-indigo-700 text-base">
                        ₹{selectedFee.total_amount?.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {selectedFee.description && (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 text-xs text-slate-600 space-y-1">
                    <p className="font-bold text-slate-700">Notice & Special Instructions:</p>
                    <p>{selectedFee.description}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Bank Details & Payment Instructions (1 Col) */}
            <div className="space-y-4">
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                    <Building className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-xs">Institutional Bank Details</h3>
                    <p className="text-[10px] text-slate-400">For NEFT / RTGS / Online Transfer</p>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2 text-xs font-mono">
                  {selectedFee.bank_account_details ? (
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed">
                      {selectedFee.bank_account_details}
                    </pre>
                  ) : (
                    <div className="space-y-1.5 text-slate-600 font-sans text-xs">
                      <p><strong>Beneficiary:</strong> Mayur Demo College</p>
                      <p><strong>Bank:</strong> Union Bank of India</p>
                      <p><strong>A/C No:</strong> 520101001234567</p>
                      <p><strong>IFSC:</strong> UBIN0552011</p>
                      <p><strong>Branch:</strong> Vasai West, Mumbai</p>
                    </div>
                  )}
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] space-y-1">
                  <p className="font-bold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Important Payment Note
                  </p>
                  <p>
                    After completing payment, please submit the UTR / Transaction Reference number along with student roll number to the accounts section.
                  </p>
                </div>
              </div>

              <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-3xl border border-indigo-100 p-5 space-y-2">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-xs">
                  <ShieldCheck className="w-4 h-4" />
                  Accounts Office Assistance
                </div>
                <p className="text-[11px] text-slate-600">
                  For scholarship verification, installment requests, or fee concession queries, visit the Administrative Block (Window 3).
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-xs space-y-3">
          <FileText className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-700 text-sm">No Fee Structure Posted Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            The college administration has not published fee schedules for your department/year yet. Please check back later.
          </p>
        </div>
      )}
    </div>
  );
};

export default StudentFees;
