import React, { useState } from 'react';
import { JournalEntry } from '../types';
import Card from './Card';

interface PinToJournalModalProps {
    isOpen: boolean;
    onClose: () => void;
    onPin: (entryId: string | 'new', newTitle?: string) => void;
    journalEntries: JournalEntry[];
}

const PinToJournalModal: React.FC<PinToJournalModalProps> = ({ isOpen, onClose, onPin, journalEntries }) => {
    const [selectedEntry, setSelectedEntry] = useState<string>('');
    const [isCreatingNew, setIsCreatingNew] = useState(false);
    const [newTitle, setNewTitle] = useState('');

    const handlePin = () => {
        if (isCreatingNew) {
            if (!newTitle.trim()) return;
            onPin('new', newTitle.trim());
        } else {
            if (!selectedEntry) return;
            onPin(selectedEntry);
        }
    };

    if (!isOpen) return null;
    
    const sortedEntries = [...journalEntries].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
            <div className="w-full max-w-md" onClick={e => e.stopPropagation()}>
                <Card>
                    <h2 className="text-xl font-bold mb-4 text-light-text-primary dark:text-dark-text-primary">Pin to Journal</h2>
                    
                    {!isCreatingNew ? (
                        <>
                            <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-4">Select a journal entry to pin this visualization to.</p>
                            <select 
                                value={selectedEntry} 
                                onChange={e => setSelectedEntry(e.target.value)}
                                className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2.5 text-light-text-primary dark:text-dark-text-primary"
                            >
                                <option value="" disabled>Choose an entry...</option>
                                {sortedEntries.map(entry => (
                                    <option key={entry.id} value={entry.id}>{entry.title}</option>
                                ))}
                            </select>
                            <button onClick={() => setIsCreatingNew(true)} className="text-sm text-brand-blue dark:text-brand-purple hover:underline mt-4">
                                ...or create a new entry
                            </button>
                        </>
                    ) : (
                         <>
                            <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-4">Create a new journal entry to pin this to.</p>
                            <input 
                                type="text"
                                value={newTitle}
                                onChange={e => setNewTitle(e.target.value)}
                                placeholder="New entry title..."
                                className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2.5 text-light-text-primary dark:text-dark-text-primary"
                                autoFocus
                            />
                            <button onClick={() => setIsCreatingNew(false)} className="text-sm text-light-text-secondary dark:text-dark-text-secondary hover:underline mt-4">
                                ...or select an existing entry
                            </button>
                        </>
                    )}
                    
                    <div className="mt-8 flex justify-end space-x-3">
                        <button onClick={onClose} className="px-4 py-2 text-sm bg-light-bg-secondary dark:bg-dark-card-secondary text-light-text-primary dark:text-dark-text-primary rounded-md hover:bg-light-border dark:hover:bg-dark-border">Cancel</button>
                        <button 
                            onClick={handlePin} 
                            disabled={!selectedEntry && !newTitle.trim()}
                            className="px-4 py-2 text-sm bg-brand-blue dark:bg-brand-purple font-semibold text-white rounded-lg hover:bg-brand-blue-dark dark:hover:bg-brand-purple-dark disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Pin Visualization
                        </button>
                    </div>
                </Card>
            </div>
        </div>
    );
};

export default PinToJournalModal;