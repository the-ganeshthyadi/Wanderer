import React, { useState } from 'react';
import Card from './Card';

interface AddTagsModalProps {
  datasetCount: number;
  initialTags?: string[];
  onClose: () => void;
  onSave: (tags: string[]) => void;
}

const AddTagsModal: React.FC<AddTagsModalProps> = ({ datasetCount, initialTags = [], onClose, onSave }) => {
  const [tags, setTags] = useState(initialTags.join(', '));
  const isEditing = initialTags.length > 0;

  const handleSave = () => {
    const tagArray = tags.split(',').map(t => t.trim()).filter(Boolean);
    onSave(tagArray);
    onClose();
  };
  
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <Card>
          <h2 className="text-xl font-bold mb-4 text-light-text-primary dark:text-dark-text-primary">{isEditing ? 'Edit Tags' : 'Add Tags'}</h2>
          <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-6">
            {isEditing 
                ? `Edit the comma-separated tags for the selected dataset.`
                : `Enter comma-separated tags to add to the ${datasetCount} selected dataset(s).`
            }
          </p>
          
          <div>
            <label htmlFor="tags-input" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-2">Tags</label>
            <input 
              id="tags-input"
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
              placeholder="e.g., e-commerce, raw-data, q4"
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
              {isEditing ? 'Save Changes' : 'Add Tags'}
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AddTagsModal;