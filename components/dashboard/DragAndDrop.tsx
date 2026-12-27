import { motion } from 'framer-motion';
import { useRef } from 'react';
import { useDashboard } from '@/app/dashboard/layout';
import { dropZoneLabel, dropZoneMaxBytes, dropZoneRefusal } from '@/lib/upload-limits';

export default function DragAndDrop() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { openDrawer, showToast, user } = useDashboard();
  const plan = user?.plan;

  const handleAreaClick = () => {
    fileInputRef.current?.click();
  };

  const handleDriveClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    openDrawer(null, null, { startWithGooglePicker: true });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > dropZoneMaxBytes(plan)) {
      showToast(dropZoneRefusal(file.name, plan), "error");
      return;
    }

    openDrawer(file, null); // General upload layout without predefined tool id bounds framing node isolates.
    // Reset input for subsequent clicks isolates bounds.
    e.target.value = '';
  };

  return (
    <motion.div 
      onClick={handleAreaClick}
      whileHover={{ scale: 1.005, opacity: 0.98 }}
      className="w-full h-40 md:h-56 border-2 border-dashed border-brand-strong rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer transition-all bg-[#fbfcfd] hover:bg-[#f8fafc] group"
    >
      {/* Invisible File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        className="hidden" 
        accept=".pdf,.docx,.doc,.jpg,.jpeg,.png"
      />

      <div className="w-12 h-12 rounded-full bg-brand-tint flex items-center justify-center text-brand-strong group-hover:scale-110 transition-transform">
        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
      </div>
      <p className="text-sm font-semibold text-[#111827]"><span className="hidden md:inline">Drag &amp; Drop files here</span><span className="md:hidden">Upload a file to get started</span></p>
      <p className="hidden md:block text-[11px] text-[#6b7280]">Support for PDF, DOCX, JPG, PNG and more. {dropZoneLabel(plan)}</p>
      <div className="flex gap-2 mt-2">
        <button 
          onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
          className="h-8 px-4 bg-brand-strong text-on-brand text-xs font-medium rounded-lg shadow-sm shadow-brand-strong/20 hover:bg-brand-hover transition-colors"
        >
          + Upload File
        </button>
        <button 
          onClick={handleDriveClick}
          className="h-8 px-4 border border-[#e2e8f0] bg-white text-xs font-medium rounded-lg hover:bg-[#f9fafb] transition-colors flex items-center gap-1.5"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 87.3 78">
            <path d="M29.1 78L0 27.5l14.6-25.3 29.1 50.5z" fill="#1fa363"/>
            <path d="M72.8 2.2l14.5 25.3-29.1 50.5H29.1z" fill="#357de8"/>
            <path d="M14.6 2.2h58.2L87.3 27.5H29.1z" fill="#ffd14c"/>
          </svg>
          Browse Drive
        </button>
      </div>
    </motion.div>
  );
}

