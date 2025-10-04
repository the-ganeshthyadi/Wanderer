import React, { useState, useCallback } from 'react';
import { UploadIcon } from './icons/UploadIcon';

interface FileUploadProps {
  onFilesSelected: (files: File[]) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFilesSelected }) => {
  const [fileCount, setFileCount] = useState<number>(0);

  const handleFileChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      const fileList = Array.from(files);
      setFileCount(fileList.length);
      onFilesSelected(fileList);
    }
  }, [onFilesSelected]);

  return (
    <div className="flex flex-col items-center justify-center p-8">
        <label htmlFor="file-upload" className="cursor-pointer w-full">
            <div className="flex flex-col items-center justify-center p-10 border-2 border-dashed border-light-border dark:border-dark-border rounded-lg hover:border-brand-blue dark:hover:border-brand-purple transition-colors duration-200">
                <UploadIcon className="w-12 h-12 text-light-text-secondary dark:text-dark-text-secondary mb-4" />
                <p className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">
                    {fileCount > 0 ? `${fileCount} file(s) selected` : 'Click to upload or drag and drop'}
                </p>
                <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">CSV files only</p>
            </div>
            <input id="file-upload" type="file" className="hidden" accept=".csv" onChange={handleFileChange} multiple />
        </label>
    </div>
  );
};

export default FileUpload;
