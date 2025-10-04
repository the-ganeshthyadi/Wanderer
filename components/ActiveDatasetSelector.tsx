import React, { useMemo } from 'react';
import { Project, Dataset } from '../types';

interface ActiveDatasetSelectorProps {
    project: Project;
    activeDatasetId: string | null;
    activeVersionId: string | null;
    onDatasetChange: (datasetId: string) => void;
    onVersionChange: (versionId: string) => void;
}

const ActiveDatasetSelector: React.FC<ActiveDatasetSelectorProps> = ({ project, activeDatasetId, activeVersionId, onDatasetChange, onVersionChange }) => {
    
    const activeDataset: Dataset | null = useMemo(() => {
        if (!activeDatasetId) return null;
        for (const collection of project.collections) {
            const found = collection.datasets.find(d => d.id === activeDatasetId);
            if (found) return found;
        }
        return null;
    }, [project.collections, activeDatasetId]);

    const sortedVersions = useMemo(() => {
        if (!activeDataset) return [];
        return [...activeDataset.versions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [activeDataset]);
    
    const totalDatasets = project.collections.reduce((sum, c) => sum + c.datasets.length, 0);

    return (
        <div className="bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg p-4 flex items-center space-x-4">
            <span className="font-semibold text-light-text-secondary dark:text-dark-text-secondary whitespace-nowrap">Active Data:</span>
            <div className="flex-1">
                <select
                    value={activeDatasetId || ''}
                    onChange={(e) => onDatasetChange(e.target.value)}
                    className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple"
                    disabled={totalDatasets === 0}
                >
                    <option value="" disabled>{totalDatasets > 0 ? 'Select a dataset...' : 'No datasets in project'}</option>
                    {project.collections.map(collection => (
                        <optgroup label={collection.name} key={collection.id}>
                            {collection.datasets.map(dataset => (
                                <option key={dataset.id} value={dataset.id}>{dataset.filename}</option>
                            ))}
                        </optgroup>
                    ))}
                </select>
            </div>
            <span className="font-semibold text-light-text-secondary dark:text-dark-text-secondary">Version:</span>
            <div className="flex-1">
                <select
                    value={activeVersionId || ''}
                    onChange={(e) => onVersionChange(e.target.value)}
                    disabled={!activeDataset || sortedVersions.length === 0}
                    className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple disabled:opacity-50"
                >
                    {sortedVersions.length > 0 ? sortedVersions.map(v => (
                        <option key={v.id} value={v.id}>{v.name} ({new Date(v.createdAt).toLocaleDateString()})</option>
                    )) : <option>No versions available</option>}
                </select>
            </div>
        </div>
    );
};

export default ActiveDatasetSelector;