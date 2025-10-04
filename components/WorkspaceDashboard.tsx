import React, { useState, useMemo, useRef, useEffect } from 'react';
import Card from './Card';
import { Workspace } from '../types';
import { MoreVerticalIcon } from './icons/MoreVerticalIcon';

interface WorkspaceDashboardProps {
    workspaces: Workspace[];
    onSelect: (name: string) => void;
    onTriggerCreate: () => void;
    onDelete: (name: string) => void;
    onRename: (workspace: Workspace) => void;
    onExport: (name: string) => void;
    onImport: (file: File) => void;
}

const WorkspaceDashboard: React.FC<WorkspaceDashboardProps> = ({ workspaces, onSelect, onTriggerCreate, onDelete, onRename, onExport, onImport }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [activeMenu, setActiveMenu] = useState<string | null>(null);
    const importInputRef = useRef<HTMLInputElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const handleImportClick = () => {
        importInputRef.current?.click();
    };

    const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            onImport(file);
        }
    };
    
    const filteredWorkspaces = useMemo(() => {
        if (!searchQuery) return workspaces;
        return workspaces.filter(w => w.name.toLowerCase().includes(searchQuery.toLowerCase()));
    }, [searchQuery, workspaces]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setActiveMenu(null);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="flex items-center justify-center h-full animate-fade-in p-4">
            <div className="w-full max-w-2xl">
                <Card className="p-0 overflow-hidden">
                    <div className="p-6">
                        <div className="flex justify-between items-center mb-6">
                            <h1 className="text-2xl font-bold text-light-text-primary dark:text-dark-text-primary">Your Workspaces</h1>
                            <div className="flex items-center space-x-2">
                                <button onClick={handleImportClick} className="px-4 py-2 text-sm bg-light-bg-secondary dark:bg-dark-card-secondary text-light-text-primary dark:text-dark-text-primary font-semibold rounded-lg hover:bg-light-border dark:hover:bg-dark-border transition-colors">
                                    Import Workspace
                                </button>
                                <input type="file" ref={importInputRef} onChange={handleFileImport} className="hidden" accept=".daiw" />
                                <button onClick={onTriggerCreate} className="px-4 py-2 text-sm bg-brand-blue dark:bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-blue-dark dark:hover:bg-brand-purple-dark transition-colors">
                                    + Create Workspace
                                </button>
                            </div>
                        </div>
                        <input
                            type="text"
                            placeholder="Search workspaces..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2.5 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
                        />
                    </div>
                    
                    <div className="max-h-[50vh] overflow-y-auto">
                        {filteredWorkspaces.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6">
                                {filteredWorkspaces.map(workspace => (
                                    <div key={workspace.name} className="bg-light-bg-secondary dark:bg-dark-card-secondary p-4 rounded-lg flex justify-between items-start group relative">
                                        <div onClick={() => onSelect(workspace.name)} className="cursor-pointer flex-grow">
                                            <p className="font-bold text-light-text-primary dark:text-dark-text-primary truncate">{workspace.name}</p>
                                            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary mt-1">
                                                {workspace.createdAt ? `Created: ${new Date(workspace.createdAt).toLocaleDateString()}` : 'No creation date'}
                                            </p>
                                        </div>
                                        <div className="relative">
                                            <button 
                                                onClick={() => setActiveMenu(activeMenu === workspace.name ? null : workspace.name)}
                                                className="p-1.5 rounded-full text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary hover:bg-light-border dark:hover:bg-dark-border opacity-50 group-hover:opacity-100 transition-opacity"
                                            >
                                                <MoreVerticalIcon className="w-5 h-5" />
                                            </button>
                                            {activeMenu === workspace.name && (
                                                 <div ref={menuRef} className="absolute right-0 mt-2 w-40 bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md shadow-lg z-20 py-1 animate-fade-in origin-top-right">
                                                    <a onClick={() => { onRename(workspace); setActiveMenu(null); }} className="block px-4 py-2 text-sm text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary cursor-pointer">Rename</a>
                                                    <a onClick={() => { onExport(workspace.name); setActiveMenu(null); }} className="block px-4 py-2 text-sm text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary cursor-pointer">Export</a>
                                                    <div className="border-t border-light-border dark:border-dark-border my-1"></div>
                                                    <a onClick={() => { onDelete(workspace.name); setActiveMenu(null); }} className="block px-4 py-2 text-sm text-red-500 hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary cursor-pointer">Delete</a>
                                                 </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-light-text-secondary dark:text-dark-text-secondary text-center py-16 px-6">{searchQuery ? 'No workspaces match your search.' : 'No workspaces found. Create one to get started.'}</p>
                        )}
                    </div>
                </Card>
            </div>
        </div>
    );
}

export default WorkspaceDashboard;