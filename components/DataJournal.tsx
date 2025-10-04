
import React, { useState, useMemo } from 'react';
import { Project, JournalEntry, VisualConfig, Dataset } from '../types';
import Card from './Card';
import { JournalIcon } from './icons/JournalIcon';
import PinnedVisualRenderer from './PinnedVisualRenderer';
import { FolderIcon } from './icons/FolderIcon';
import { FileIcon } from './icons/FileIcon';
import { ChevronLeftIcon } from './icons/ChevronLeftIcon';
import { ChevronRightIcon } from './icons/ChevronRightIcon';

// --- Sub-Components ---

const JournalEntryModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onSave: (entry: JournalEntry) => void;
    existingEntry?: JournalEntry | null;
}> = ({ isOpen, onClose, onSave, existingEntry }) => {
    const [title, setTitle] = useState(existingEntry?.title || '');
    const [content, setContent] = useState(existingEntry?.content || '');
    const [tags, setTags] = useState(existingEntry?.tags?.join(', ') || '');
    const [error, setError] = useState('');

    React.useEffect(() => {
        if (existingEntry) {
            setTitle(existingEntry.title);
            setContent(existingEntry.content);
            setTags(existingEntry.tags.join(', '));
        } else {
            setTitle('');
            setContent('');
            setTags('');
        }
    }, [existingEntry, isOpen]);

    const handleSave = () => {
        if (!title.trim()) {
            setError('Title is required.');
            return;
        }
        const entry: JournalEntry = {
            id: existingEntry?.id || `entry-${Date.now()}`,
            title: title.trim(),
            content,
            tags: tags.split(',').map(t => t.trim()).filter(Boolean),
            createdAt: existingEntry?.createdAt || new Date().toISOString(),
            pinnedVisuals: existingEntry?.pinnedVisuals || [],
        };
        onSave(entry);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
            <div className="w-full max-w-2xl" onClick={e => e.stopPropagation()}>
                <Card>
                    <h2 className="text-xl font-bold mb-4 text-light-text-primary dark:text-dark-text-primary">{existingEntry ? 'Edit Journal Entry' : 'New Journal Entry'}</h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">Title <span className="text-red-400">*</span></label>
                            <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" placeholder="e.g., Anomaly in Q4 Sales Data" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">Content</label>
                            <textarea value={content} onChange={e => setContent(e.target.value)} rows={8} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" placeholder="Describe your findings, observations, or next steps..."></textarea>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">Tags</label>
                            <input type="text" value={tags} onChange={e => setTags(e.target.value)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" placeholder="e.g., q4-results, anomaly, marketing" />
                        </div>
                    </div>
                    {error && <p className="text-red-400 text-sm mt-4">{error}</p>}
                    <div className="mt-8 flex justify-end space-x-3">
                        <button onClick={onClose} className="px-4 py-2 text-sm bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-md hover:bg-light-border dark:hover:bg-dark-border">Cancel</button>
                        <button onClick={handleSave} className="px-4 py-2 text-sm bg-brand-purple font-semibold text-white rounded-lg hover:bg-brand-purple-dark">Save Entry</button>
                    </div>
                </Card>
            </div>
        </div>
    );
};


const JournalEntryCard: React.FC<{
    entry: JournalEntry;
    project: Project;
    onEdit: () => void;
    onDelete: () => void;
}> = ({ entry, project, onEdit, onDelete }) => {
    return (
        <Card>
            <div className="flex justify-between items-start">
                <div>
                    <h3 className="text-lg font-bold text-light-text-primary dark:text-dark-text-primary mb-1">{entry.title}</h3>
                    <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">{new Date(entry.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex space-x-2">
                    <button onClick={onEdit} className="text-sm px-3 py-1 bg-light-bg-secondary dark:bg-dark-bg-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md">Edit</button>
                    <button onClick={onDelete} className="text-sm px-3 py-1 bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/50 dark:text-red-400 dark:hover:bg-red-900 rounded-md">Delete</button>
                </div>
            </div>
            {entry.content && (
                <div className="mt-4 prose dark:prose-invert prose-sm max-w-none text-light-text-secondary dark:text-dark-text-secondary whitespace-pre-wrap">
                    {entry.content}
                </div>
            )}
            
            {entry.pinnedVisuals && entry.pinnedVisuals.length > 0 && (
                 <div className="mt-4 pt-4 border-t border-light-border dark:border-dark-border space-y-4">
                    {entry.pinnedVisuals.map(visual => (
                        <PinnedVisualRenderer key={visual.id} project={project} visual={visual} />
                    ))}
                 </div>
            )}

            {entry.tags && entry.tags.length > 0 && (
                <div className="mt-4 flex items-center space-x-2">
                    {entry.tags.map(tag => (
                        <span key={tag} className="text-xs bg-brand-purple/10 text-brand-purple px-2 py-0.5 rounded-full">{tag}</span>
                    ))}
                </div>
            )}
        </Card>
    );
}

// --- Main Component ---

interface DataJournalProps {
    project: Project;
    onUpdateEntries: (entries: JournalEntry[]) => void;
}

const DataJournal: React.FC<DataJournalProps> = ({ project, onUpdateEntries }) => {
    const [selectedDataset, setSelectedDataset] = useState<Dataset | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [entryToEdit, setEntryToEdit] = useState<JournalEntry | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isDatasetSidebarCollapsed, setIsDatasetSidebarCollapsed] = useState(false);

    const entries = project.journalEntries || [];

    const filteredEntries = useMemo(() => {
        const sorted = [...entries].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        
        let results = sorted;

        if (searchQuery.trim()) {
            const lowerCaseQuery = searchQuery.toLowerCase();
            results = sorted.filter(entry =>
                entry.title.toLowerCase().includes(lowerCaseQuery) ||
                entry.content.toLowerCase().includes(lowerCaseQuery) ||
                (entry.tags || []).some(tag => tag.toLowerCase().includes(lowerCaseQuery))
            );
        }
        
        if (selectedDataset) {
            results = results.filter(entry =>
                entry.pinnedVisuals?.some(v => v.datasetId === selectedDataset.id)
            );
        }

        return results;
    }, [entries, searchQuery, selectedDataset]);

    const handleSaveEntry = (entry: JournalEntry) => {
        const existingIndex = entries.findIndex(e => e.id === entry.id);
        let newEntries;
        if (existingIndex > -1) {
            newEntries = [...entries];
            newEntries[existingIndex] = entry;
        } else {
            newEntries = [...entries, entry];
        }
        onUpdateEntries(newEntries);
    };

    const handleDeleteEntry = (entryId: string) => {
        if (window.confirm("Are you sure you want to delete this journal entry?")) {
            const newEntries = entries.filter(e => e.id !== entryId);
            onUpdateEntries(newEntries);
        }
    };

    return (
        <div className="flex flex-col h-full">
            <div className="flex-shrink-0 mb-6 flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-bold text-light-text-primary dark:text-dark-text-primary">Data Journal</h2>
                    <p className="text-light-text-secondary dark:text-dark-text-secondary">Chronicle your project's story and insights.</p>
                </div>
                <button
                    onClick={() => { setEntryToEdit(null); setIsModalOpen(true); }}
                    className="px-4 py-2 bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-purple-dark transition-colors"
                >
                    + New Entry
                </button>
            </div>

            <div className="flex-grow flex gap-8 overflow-hidden">
                <aside className={`flex flex-col bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg transition-all duration-300 ease-in-out ${isDatasetSidebarCollapsed ? 'w-20' : 'w-1/4'}`}>
                    <div className="p-3 flex-shrink-0 flex items-center justify-between border-b border-light-border dark:border-dark-border">
                        <h3 className={`text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary uppercase tracking-wider transition-opacity duration-300 whitespace-nowrap ${isDatasetSidebarCollapsed ? 'opacity-0' : 'opacity-100'}`}>
                            Filter
                        </h3>
                        <button onClick={() => setIsDatasetSidebarCollapsed(!isDatasetSidebarCollapsed)} className="p-1 rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary">
                            {isDatasetSidebarCollapsed ? <ChevronRightIcon className="w-5 h-5" /> : <ChevronLeftIcon className="w-5 h-5" />}
                        </button>
                    </div>
                    <div className="flex-grow overflow-y-auto p-3 pr-2">
                        <div 
                            onClick={() => setSelectedDataset(null)}
                            title="All Entries"
                            className={`flex items-center space-x-3 p-2 rounded-md cursor-pointer mb-2 transition-colors duration-200 border
                                ${!selectedDataset ? 'bg-brand-purple/20 text-brand-purple border-brand-purple/50' : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary border-transparent'}
                                ${isDatasetSidebarCollapsed ? 'justify-center' : ''}
                            `}
                        >
                            <JournalIcon className="w-5 h-5 flex-shrink-0" />
                            <span className={`truncate text-sm font-semibold transition-opacity ${isDatasetSidebarCollapsed ? 'opacity-0 w-0' : 'opacity-100'}`}>All Entries</span>
                        </div>
                        <hr className="border-light-border dark:border-dark-border my-2" />
                        {project.collections.map(collection => (
                           <div key={collection.id} className="mb-3">
                                <p className={`flex items-center space-x-2 text-xs font-bold text-gray-500 mb-2 px-2 transition-all duration-300 ${isDatasetSidebarCollapsed ? 'justify-center' : ''}`}>
                                    <FolderIcon className="w-4 h-4 flex-shrink-0" /> 
                                    <span className={`truncate transition-opacity ${isDatasetSidebarCollapsed ? 'opacity-0 w-0' : 'opacity-100'}`}>{collection.name}</span>
                                </p>
                                {collection.datasets.map(dataset => (
                                    <div key={dataset.id} onClick={() => setSelectedDataset(dataset)}
                                        title={dataset.filename}
                                        className={`flex items-center space-x-3 p-2 rounded-md cursor-pointer mb-1 transition-colors duration-200 border
                                            ${selectedDataset?.id === dataset.id ? 'bg-brand-purple/20 text-brand-purple border-brand-purple/50' : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary border-transparent'}
                                            ${isDatasetSidebarCollapsed ? 'justify-center' : ''}
                                        `}>
                                        <FileIcon className="w-5 h-5 flex-shrink-0" />
                                        <span className={`truncate text-sm transition-opacity ${isDatasetSidebarCollapsed ? 'opacity-0 w-0' : 'opacity-100'}`}>{dataset.filename}</span>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                </aside>
                <main className="flex-1 overflow-y-auto pr-2">
                    <div className="mb-6">
                        <input
                            type="text"
                            placeholder="Search journal by title, content, or tag..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md p-2.5 pl-4 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-purple focus:border-brand-purple"
                        />
                    </div>
                    {selectedDataset && (
                        <div className="mb-4 p-3 bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-lg text-sm text-light-text-secondary dark:text-dark-text-secondary">
                            Filtering entries related to: <span className="font-semibold text-brand-purple">{selectedDataset.filename}</span>
                        </div>
                    )}
                    {filteredEntries.length === 0 ? (
                        <Card>
                            <div className="flex flex-col items-center justify-center p-12 text-center">
                                <JournalIcon className="w-16 h-16 text-brand-purple mb-6" />
                                <h3 className="text-2xl font-bold text-light-text-primary dark:text-dark-text-primary mb-2">{searchQuery || selectedDataset ? 'No Matching Entries' : 'Your Journal is Empty'}</h3>
                                <p className="text-light-text-secondary dark:text-dark-text-secondary max-w-md">
                                    {searchQuery || selectedDataset ? 'Try a different search or filter.' : 'Click "New Entry" to log your first insight.'}
                                </p>
                            </div>
                        </Card>
                    ) : (
                        <div className="space-y-6">
                            {filteredEntries.map(entry => (
                                <JournalEntryCard
                                    key={entry.id}
                                    entry={entry}
                                    project={project}
                                    onEdit={() => { setEntryToEdit(entry); setIsModalOpen(true); }}
                                    onDelete={() => handleDeleteEntry(entry.id)}
                                />
                            ))}
                        </div>
                    )}
                </main>
            </div>

            <JournalEntryModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSave={handleSaveEntry}
                existingEntry={entryToEdit}
            />
        </div>
    );
};

export default DataJournal;