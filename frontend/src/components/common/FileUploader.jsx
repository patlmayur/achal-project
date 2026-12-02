import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, CheckCircle2, AlertCircle, X, Eye } from 'lucide-react';
import DocumentViewerModal from './DocumentViewerModal';

const MAX_DEFAULT_SIZE = 20 * 1024 * 1024; // 20 MB
const DEFAULT_EXTS = ['pdf', 'doc', 'docx'];

const FileUploader = ({
  files,
  setFiles,
  onFilesSelected,
  maxFiles = 1,
  maxSizeMB = 20,
  allowedExtensions = ['.pdf', '.doc', '.docx']
}) => {
  const [internalFiles, setInternalFiles] = useState([]);
  const [previewFile, setPreviewFile] = useState(null);
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);

  // Normalize extensions (strip leading dot, lowercase)
  const normalizedExts = (allowedExtensions && allowedExtensions.length > 0)
    ? allowedExtensions.map(e => e.replace(/^\./, '').toLowerCase())
    : DEFAULT_EXTS;

  const maxSizeBytes = (maxSizeMB || 20) * 1024 * 1024;

  // Use controlled files prop if provided, else internal state
  const selectedFiles = files !== undefined ? files : internalFiles;

  const updateFiles = (newFiles) => {
    if (setFiles) {
      setFiles(newFiles);
    }
    if (onFilesSelected) {
      onFilesSelected(newFiles);
    }
    if (files === undefined) {
      setInternalFiles(newFiles);
    }
  };

  const validateAndAddFiles = (fileList) => {
    setError(null);
    const valid = [];
    const filesArray = Array.from(fileList);

    if (filesArray.length > maxFiles) {
      setError(`Maximum ${maxFiles} file(s) allowed.`);
      return;
    }

    for (const file of filesArray) {
      const ext = file.name.split('.').pop().toLowerCase();
      if (!normalizedExts.includes(ext)) {
        setError(`Invalid format: '${file.name}'. Only ${normalizedExts.map(e => e.toUpperCase()).join(', ')} files are permitted.`);
        return;
      }
      if (file.size > maxSizeBytes) {
        setError(`File '${file.name}' exceeds the ${maxSizeMB} MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
        return;
      }
      valid.push(file);
    }

    updateFiles(valid);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndAddFiles(e.dataTransfer.files);
    }
  };

  const handleRemove = (index) => {
    const updated = selectedFiles.filter((_, i) => i !== index);
    updateFiles(updated);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-150 ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/50'
            : 'border-slate-300 hover:border-indigo-400 bg-slate-50/50 hover:bg-slate-50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.doc,.docx"
          multiple={maxFiles > 1}
          onChange={(e) => e.target.files && validateAndAddFiles(e.target.files)}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
            <UploadCloud className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-700">
              Click to upload or drag & drop files
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Supported: PDF, DOC, DOCX (Max 20 MB per file)
            </p>
          </div>
        </div>
      </div>

      {/* Validation Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Selected Files List */}
      {selectedFiles.length > 0 && (
        <div className="space-y-2">
          {selectedFiles.map((file, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-800 truncate max-w-xs sm:max-w-md">
                    {file.name}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB • {file.name.split('.').pop().toUpperCase()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewFile(file);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition shadow-2xs"
                  title="Preview & Verify Document before submitting"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview / Verify</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(idx);
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition"
                  title="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Verification Preview Modal */}
      <DocumentViewerModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        file={previewFile}
        isVerification={true}
      />
    </div>
  );
};

export default FileUploader;
