import React, { useState } from 'react';
import Card from './Card';

interface SaveVersionModalProps {
  onClose: () => void;
  onSave: (versionName: string) => void;
}

const SaveVersionModal: React.FC<SaveVersionModalProps> = ({ onClose, onSave }) => {
  const [versionName, setVersionName] = useState(`Edits from ${new Date().toLocaleDateString()}`);
  
  const handleSave = () => {
    if (versionName.trim()) {
      onSave(versionName.trim());
    }
  };
  
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <h2 className="text-xl font-bold mb-4 text-light-text-primary dark:text-dark-text-primary">Save New Version</h2>
          <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-6">Describe the changes you made in this version (e.g., "Removed outliers", "Filled missing values").</p>
          
          <div>
            <label htmlFor="version-name" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-2">Version Description</label>
            <input 
              id="version-name"
              type="text"
              value={versionName}
              onChange={(e) => setVersionName(e.target.value)}
              className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            />
          </div>
          
          <div className="mt-8 flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm bg-light-bg-secondary dark:bg-dark-card-secondary text-light-text-primary dark:text-dark-text-primary rounded-md hover:bg-light-border dark:hover:bg-dark-border transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 text-sm bg-brand-blue dark:bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-blue-dark dark:hover:bg-brand-purple-dark transition-colors"
            >
              Save Version
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default SaveVersionModal;