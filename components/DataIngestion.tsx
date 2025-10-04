import React, { useState, useCallback } from 'react';
import FileUpload from './FileUpload';
import ManualEntry from './ManualEntry';
import Card from './Card';
import { UploadIcon } from './icons/UploadIcon';
import { StagedFile } from '../types';

interface InternalStagedFile {
    id: string;
    file: File;
    tags: string; // Stored as comma-separated string for easy input binding
}

interface DataIngestionProps {
  mode: 'new-project' | 'add-datasets';
  onCreateProject?: (projectName: string, files: StagedFile[]) => void;
  onAddDatasets?: (files: StagedFile[]) => void;
}

const DataIngestion: React.FC<DataIngestionProps> = ({ mode, onCreateProject, onAddDatasets }) => {
  const [projectName, setProjectName] = useState('');
  const [stagedFiles, setStagedFiles] = useState<InternalStagedFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  const handleFilesSelected = (files: File[]) => {
      const newStagedFiles = files.map(file => ({
          id: `${file.name}-${file.lastModified}`,
          file,
          tags: ''
      }));
      setStagedFiles(newStagedFiles);
  }

  const handleTagChange = (id: string, newTags: string) => {
      setStagedFiles(currentFiles => 
          currentFiles.map(sf => sf.id === id ? { ...sf, tags: newTags } : sf)
      );
  };
  
  const handleRemoveFile = (id: string) => {
      setStagedFiles(currentFiles => currentFiles.filter(sf => sf.id !== id));
  };

  const handleSubmit = () => {
    setError(null);
    if (stagedFiles.length === 0) {
        setError("Please add at least one file.");
        return;
    }

    const filesToSubmit: StagedFile[] = stagedFiles.map(sf => ({
        file: sf.file,
        tags: sf.tags.split(',').map(t => t.trim()).filter(Boolean)
    }));

    if (mode === 'new-project' && onCreateProject) {
      if (!projectName.trim()) {
        setError("Project name is required.");
        return;
      }
      onCreateProject(projectName.trim(), filesToSubmit);
    } else if (mode === 'add-datasets' && onAddDatasets) {
      onAddDatasets(filesToSubmit);
    }
  };

  const renderStagedFiles = () => (
    <div className="space-y-4">
        <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Files to Upload</h3>
        {stagedFiles.map(({ id, file, tags }) => (
            <div key={id} className="bg-light-bg-secondary dark:bg-dark-bg-secondary p-4 rounded-lg flex items-center justify-between animate-fade-in">
                <div className="flex-1 mr-4">
                    <p className="text-sm font-medium text-light-text-primary dark:text-dark-text-primary truncate">{file.name}</p>
                    <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">{Math.round(file.size / 1024)} KB</p>
                </div>
                <div className="flex-1">
                     <input 
                      type="text"
                      value={tags}
                      onChange={(e) => handleTagChange(id, e.target.value)}
                      className="w-full bg-light-card dark:bg-dark-bg border border-light-border dark:border-dark-border rounded-md p-2 text-sm text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue focus:border-brand-blue"
                      placeholder="Tags (comma-separated)"
                    />
                </div>
                <button onClick={() => handleRemoveFile(id)} className="ml-4 text-light-text-secondary dark:text-dark-text-secondary hover:text-red-500">&times;</button>
            </div>
        ))}
        <div className="flex justify-between items-center pt-4">
            <button 
                onClick={() => setStagedFiles([])} 
                className="text-sm text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary"
            >
                Clear All
            </button>
            <button 
                onClick={handleSubmit} 
                className="px-6 py-2 bg-brand-blue text-white font-semibold rounded-lg hover:bg-brand-blue-dark transition-colors duration-200"
            >
                {mode === 'new-project' ? 'Create Project' : 'Add Datasets'}
            </button>
        </div>
    </div>
  );

  return (
    <div>
        <h2 className="text-3xl font-bold text-light-text-primary dark:text-dark-text-primary mb-8">
            {mode === 'new-project' ? 'Create New Project' : 'Add Datasets'}
        </h2>
        <Card>
            {mode === 'new-project' && (
                <div className="p-4 border-b border-light-border dark:border-dark-border">
                    <label htmlFor="project-name" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-2">Project Name</label>
                    <input 
                      id="project-name"
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      className="w-full bg-light-bg dark:bg-dark-bg border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue focus:border-brand-blue"
                      placeholder="e.g., Q4 Marketing Analysis"
                    />
                </div>
            )}
            
            <div className="p-6">
                {stagedFiles.length > 0 ? (
                    renderStagedFiles()
                ) : (
                    <>
                        <FileUpload onFilesSelected={handleFilesSelected} />
                        <div className="text-center text-light-text-secondary dark:text-dark-text-secondary my-2">OR</div>
                        <ManualEntry onFileCreated={handleFilesSelected} />
                    </>
                )}
            </div>
            
            {error && <p className="p-4 text-sm text-red-400 border-t border-light-border dark:border-dark-border">{error}</p>}
        </Card>
    </div>
  );
};

export default DataIngestion;
