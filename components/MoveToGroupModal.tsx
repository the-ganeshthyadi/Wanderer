import React, { useState } from 'react';
import Card from './Card';

interface MoveToGroupModalProps {
  datasetName: string;
  currentGroupName?: string;
  existingGroups: string[];
  onClose: () => void;
  onMove: (newGroup: string) => void;
}

const MoveToGroupModal: React.FC<MoveToGroupModalProps> = ({ datasetName, currentGroupName, existingGroups, onClose, onMove }) => {
  const [selectedGroup, setSelectedGroup] = useState(currentGroupName || '');
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  const handleMove = () => {
    let finalGroup = selectedGroup;
    if (isCreatingNew && newGroupName.trim()) {
      finalGroup = newGroupName.trim();
    }
    
    if (finalGroup && finalGroup !== currentGroupName) {
        onMove(finalGroup);
    }
    onClose();
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === '__new__') {
        setIsCreatingNew(true);
        setSelectedGroup('');
    } else {
        setIsCreatingNew(false);
        setSelectedGroup(value);
    }
  };
  
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <h2 className="text-xl font-bold mb-4 text-light-text-primary dark:text-dark-text-primary">Move Dataset to Collection</h2>
          <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-6">Select a new collection for the dataset "{datasetName}".</p>
          
          <div>
            <label htmlFor="group-select" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-2">Collection</label>
            <select
              id="group-select"
              value={isCreatingNew ? '__new__' : selectedGroup}
              onChange={handleSelectChange}
              className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2.5 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
            >
              <option value="" disabled>Select a collection</option>
              {existingGroups.filter(g => g !== currentGroupName).map(group => (
                <option key={group} value={group}>{group}</option>
              ))}
              <option value="__new__">-- Create New Collection --</option>
            </select>

            {isCreatingNew && (
                <div className="mt-4">
                    <label htmlFor="new-group-name" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-2">New Collection Name</label>
                    <input 
                        id="new-group-name"
                        type="text"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
                        placeholder="e.g., Q4 Analysis"
                        autoFocus
                    />
                </div>
            )}
          </div>
          
          <div className="mt-8 flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm bg-light-bg-secondary dark:bg-dark-card-secondary text-light-text-primary dark:text-dark-text-primary rounded-md hover:bg-light-border dark:hover:bg-dark-border transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleMove}
              className="px-4 py-2 text-sm bg-brand-blue dark:bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-blue-dark dark:hover:bg-brand-purple-dark transition-colors"
              disabled={!isCreatingNew && !selectedGroup}
            >
              Move Dataset
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default MoveToGroupModal;