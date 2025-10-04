import React, { useState } from 'react';
import Card from './Card';

interface CreateCollectionModalProps {
  existingCollections: string[];
  onClose: () => void;
  onCreate: (collectionName: string) => void;
}

const CreateCollectionModal: React.FC<CreateCollectionModalProps> = ({ existingCollections, onClose, onCreate }) => {
  const [collectionName, setCollectionName] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  const handleCreate = () => {
    const trimmedName = collectionName.trim();
    if (!trimmedName) {
      setError("Collection name cannot be empty.");
      return;
    }
    if (existingCollections.some(c => c.toLowerCase() === trimmedName.toLowerCase())) {
        setError("A collection with this name already exists.");
        return;
    }
    onCreate(trimmedName);
  };
  
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <h2 className="text-xl font-bold mb-4 text-light-text-primary dark:text-dark-text-primary">Create New Collection</h2>
          <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-6">Enter a name for your new collection (folder).</p>
          
          <div>
            <label htmlFor="collection-name" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-2">Collection Name</label>
            <input 
              id="collection-name"
              type="text"
              value={collectionName}
              onChange={(e) => {
                setCollectionName(e.target.value);
                setError(null);
              }}
              className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
              placeholder="e.g., Raw Survey Data"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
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
              onClick={handleCreate}
              className="px-4 py-2 text-sm bg-brand-blue dark:bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-blue-dark dark:hover:bg-brand-purple-dark transition-colors"
            >
              Create
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default CreateCollectionModal;