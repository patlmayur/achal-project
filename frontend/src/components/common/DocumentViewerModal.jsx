import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Eye,
  FileCode
} from 'lucide-react';

const DocumentViewerModal = ({
  isOpen,
  onClose,
  file,
  onVerified,
  isVerification = false
}) => {
  const [fileUrl, setFileUrl] = useState(null);
  const [isLocalBlob, setIsLocalBlob] = useState(false);

  useEffect(() => {
    if (!isOpen || !file) {
      if (fileUrl && isLocalBlob) {
        URL.revokeObjectURL(fileUrl);
      }
      setFileUrl(null);
      setIsLocalBlob(false);
      return;
    }

    // Case 1: Local File object (before upload)
    if (file instanceof File || file instanceof Blob) {
      const url = URL.createObjectURL(file);
      setFileUrl(url);
      setIsLocalBlob(true);
      return () => {
        URL.revokeObjectURL(url);
      };
    }

    // Case 2: Remote file from server
    const fileName = file.file_name || file.fileName;
    if (fileName) {
      const token = localStorage.getItem('token');
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const url = `${base}/assignments/files/view/${encodeURIComponent(fileName)}?token=${encodeURIComponent(token || '')}`;
      setFileUrl(url);
      setIsLocalBlob(false);
    }
  }, [isOpen, file]);

  if (!isOpen || !file) return null;

  const fileName = file.original_name || file.name || file.file_name || 'document';
  const ext = fileName.split('.').pop().toLowerCase();
  const isPdf = ext === 'pdf';
  const isDoc = ext === 'doc' || ext === 'docx';

  const fileSize = file.size !== undefined
    ? (file.size / (1024 * 1024)).toFixed(2)
    : file.file_size !== undefined
    ? (file.file_size / (1024 * 1024)).toFixed(2)
    : null;

  const handleDownload = () => {
    if (file instanceof File) {
      const a = document.createElement('a');
      a.href = fileUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else {
      const token = localStorage.getItem('token');
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const downloadName = file.file_name || file.fileName;
      const downloadUrl = `${base}/assignments/files/download/${encodeURIComponent(downloadName)}?token=${encodeURIComponent(token || '')}`;
      window.open(downloadUrl, '_blank');
    }
  };

  const handleOpenNewTab = () => {
    if (fileUrl) {
      window.open(fileUrl, '_blank');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-5xl h-[88vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className={`p-2 rounded-xl shrink-0 ${isPdf ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700'}`}>
              <FileText className="w-5 h-5" />
            </div>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-800 truncate" title={fileName}>
                  {fileName}
                </h3>
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                  isPdf ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                }`}>
                  {ext}
                </span>
                {fileSize && (
                  <span className="text-[11px] font-medium text-slate-400">
                    {fileSize} MB
                  </span>
                )}
              </div>
              {isVerification && (
                <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1 mt-0.5">
                  <Eye className="w-3 h-3" /> Verification Mode: Confirm this is your intended coursework file
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {fileUrl && (
              <button
                type="button"
                onClick={handleOpenNewTab}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg shadow-xs transition"
                title="Open in new browser tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Tab</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition"
              title="Download file"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200 transition ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body / Viewer */}
        <div className="flex-1 bg-slate-100 relative overflow-hidden flex flex-col">
          {isPdf ? (
            fileUrl ? (
              <iframe
                src={`${fileUrl}#toolbar=1&navpanes=1`}
                title={fileName}
                className="w-full h-full border-0 bg-white"
              />
            ) : (
              <div className="flex-1 flex items-center justify-center p-6 text-slate-400 text-xs">
                Preparing PDF preview...
              </div>
            )
          ) : isDoc ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-lg mx-auto space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shadow-inner">
                <FileText className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-800">Microsoft Word Document</h4>
                <p className="text-xs text-slate-500 mt-1">
                  <strong>{fileName}</strong> ({fileSize} MB)
                </p>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  Web browsers cannot directly render proprietary Word (.doc / .docx) files inline without downloading or opening in desktop Microsoft Word / LibreOffice.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition"
                >
                  <Download className="w-4 h-4" /> Download & Open in Word
                </button>
                {fileUrl && (
                  <button
                    type="button"
                    onClick={handleOpenNewTab}
                    className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" /> Open File
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 text-xs">
              <FileCode className="w-12 h-12 text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700">{fileName}</p>
              <p className="mt-1">Preview is not supported for this file format.</p>
              <button
                type="button"
                onClick={handleDownload}
                className="mt-3 px-3.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Download File
              </button>
            </div>
          )}
        </div>

        {/* Verification Footer (if student verifying before submitting) */}
        {isVerification && (
          <div className="px-5 py-3 bg-amber-50 border-t border-amber-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-amber-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Verify that all questions, diagrams, and student details are accurate.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onVerified) onVerified();
                onClose();
              }}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" />
              Verified — Return to Submit
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

export default DocumentViewerModal;
