import React, { useState, useCallback } from 'react';

interface ManualEntryProps {
  onFileCreated: (files: File[]) => void;
}

const ManualEntry: React.FC<ManualEntryProps> = ({ onFileCreated }) => {
  const [csvText, setCsvText] = useState<string>('date,category,value\n2024-01-01,sales,100\n2024-01-02,marketing,50');
  const [error, setError] = useState<string | null>(null);

  const handleSetFile = useCallback(() => {
    setError(null);
    if (csvText.trim() === '') {
        setError("CSV data cannot be empty.");
        return;
    }
    const file = new File([csvText], "manual_entry.csv", { type: "text/csv" });
    onFileCreated([file]);
  }, [csvText, onFileCreated]);

  return (
    <div className="p-4">
      <h3 className="text-lg font-semibold mb-2 text-light-text-primary dark:text-dark-text-primary">Enter Data in CSV Format</h3>
      <textarea
        className="w-full h-48 p-3 bg-light-bg dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md text-light-text-primary dark:text-dark-text-primary font-mono text-sm focus:ring-2 focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
        value={csvText}
        onChange={(e) => setCsvText(e.target.value)}
        placeholder="e.g., header1,header2\nvalue1,value2"
      />
      <div className="mt-4 flex justify-end items-center">
        {error && <p className="mr-4 text-sm text-red-400">{error}</p>}
        <button
          onClick={handleSetFile}
          className="px-6 py-2 bg-light-bg-secondary dark:bg-dark-bg-secondary text-light-text-primary dark:text-dark-text-primary font-semibold rounded-lg hover:bg-light-border dark:hover:bg-dark-border transition-colors duration-200"
        >
          Use This Data
        </button>
      </div>
    </div>
  );
};

export default ManualEntry;
