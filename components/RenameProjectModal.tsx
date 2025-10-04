// Fix: Provide content for the RenameProjectModal component.
import React, { useState } from 'react';
import Card from './Card';

interface RenameProjectModalProps {
  currentName: string;
  existingProjects: string[];
  onClose: () => void;
  onRename: (newName: string) => void;
}

const RenameProjectModal: React.FC<RenameProjectModalProps> = ({ currentName, existingProjects, onClose, onRename }) => {
  const [newName, setNewName] = useState(currentName);
  const [error, setError] = useState('');
  
  const handleRename = () => {
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setError("Project name cannot be empty.");
      return;
    }
    if (trimmedName.toLowerCase() !== currentName.toLowerCase() && existingProjects.some(p => p.toLowerCase() === trimmedName.toLowerCase())) {
        setError("A project with this name already exists.");
        return;
    }
    
    onRename(trimmedName);
  };
  
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <h2 className="text-xl font-bold mb-4 text-light-text-primary dark:text-dark-text-primary">Rename Project</h2>
          <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-6">Enter a new name for the project "{currentName}".</p>
          
          <div>
            <label htmlFor="project-name" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-2">Project Name</label>
            <input 
              id="project-name"
              type="text"
              value={newName}
              onChange={(e) => {
                  setNewName(e.target.value);
                  setError('');
              }}
              className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleRename()}
            />
            {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
          </div>
          
          <div className="mt-8 flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm bg-light-bg-secondary dark:bg-dark-card-secondary text-light-text-primary dark:text-dark-text-primary rounded-md hover:bg-light-border dark:hover:bg-dark-border transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleRename}
              className="px-4 py-2 text-sm bg-brand-blue dark:bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-blue-dark dark:hover:bg-brand-purple-dark transition-colors"
            >
              Rename
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default RenameProjectModal;