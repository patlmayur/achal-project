import React, { useState } from 'react';
import Modal from './Modal';
import { User } from 'lucide-react';

export const getMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const serverBase = apiBase.replace(/\/api\/?$/, '');
  return `${serverBase}${url.startsWith('/') ? '' : '/'}${url}`;
};

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-20 h-20 text-lg'
};

const getInitials = (name) => {
  if (!name) return 'ST';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const StudentAvatar = ({
  photoUrl,
  name,
  rollNumber,
  subtitle,
  size = 'md',
  shape = 'circle',
  enablePreview = true,
  className = ''
}) => {
  const [imgError, setImgError] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const resolvedUrl = !imgError ? getMediaUrl(photoUrl) : '';
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const shapeClass = shape === 'square' ? 'rounded-md' : 'rounded-full';
  const initials = getInitials(name);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          if (!enablePreview) return;
          e.stopPropagation();
          setIsPreviewOpen(true);
        }}
        title={enablePreview ? `View ${name || 'student'} photo` : name}
        className={`relative shrink-0 ${shapeClass} overflow-hidden border border-slate-300 bg-slate-100 text-slate-600 font-bold flex items-center justify-center shadow-2xs ${
          enablePreview ? 'cursor-pointer hover:ring-2 hover:ring-indigo-400 transition' : 'cursor-default'
        } ${sizeClass} ${className}`}
      >
        {resolvedUrl ? (
          <img
            src={resolvedUrl}
            alt={name || 'Student photo'}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : shape === 'square' ? (
          <User className="w-5 h-5 text-slate-400" />
        ) : (
          <span>{initials}</span>
        )}
      </button>

      {enablePreview && isPreviewOpen && (
        <Modal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          title={name ? `Student Photo — ${name}` : 'Student Photo'}
          maxWidth="max-w-sm"
        >
          <div className="flex flex-col items-center text-center space-y-3 py-2">
            <div className="w-48 h-48 rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-100 flex items-center justify-center shadow-inner">
              {resolvedUrl ? (
                <img
                  src={resolvedUrl}
                  alt={name || 'Student photo'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center text-slate-400 gap-2">
                  <User className="w-14 h-14" />
                  <span className="text-xs font-medium">No photo uploaded</span>
                </div>
              )}
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-800">{name || 'Unknown Student'}</h4>
              {rollNumber && (
                <p className="text-xs font-mono font-semibold text-indigo-600 mt-0.5">
                  Roll No: {rollNumber}
                </p>
              )}
              {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

export default StudentAvatar;
