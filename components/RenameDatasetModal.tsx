
import React, { useState } from 'react';
import Card from './Card';

interface RenameDatasetModalProps {
  currentName: string;
  onClose: () => void;
  onRename: (newName: string) => void;
}

const RenameDatasetModal: React.FC<RenameDatasetModalProps> = ({ currentName, onClose, onRename }) => {
  const [newName, setNewName] = useState(currentName);
  
  const handleRename = () => {
    if (newName.trim() && newName.trim() !== currentName) {
      onRename(newName.trim());
      onClose();
    } else {
      onClose();
    }
  };
  
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <h2 className="text-xl font-bold mb-4 text-white">Rename Dataset</h2>
          <p className="text-sm text-gray-400 mb-6">Enter a new name for the dataset "{currentName}".</p>
          
          <div>
            <label htmlFor="dataset-name" className="block text-sm font-medium text-gray-300 mb-2">Dataset Name</label>
            <input 
              id="dataset-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white focus:ring-brand-purple focus:border-brand-purple"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleRename()}
            />
          </div>
          
          <div className="mt-8 flex justify-end space-x-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm bg-zinc-800 text-white rounded-md hover:bg-zinc-700 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleRename}
              className="px-4 py-2 text-sm bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-purple-dark transition-colors"
            >
              Rename
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default RenameDatasetModal;
