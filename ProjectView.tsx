import React, { useState, useMemo } from 'react';
import { Project, Dataset, Collection } from './types';
import Card from './components/Card';
import VersionHistoryModal from './components/VersionHistoryModal';
import MoveToGroupModal from './components/MoveToGroupModal';
import CreateCollectionModal from './components/CreateCollectionModal';

interface ProjectViewProps {
  project: Project;
  onSelectVersion: (datasetId: string, versionId: string) => void;
  onAddDatasets: () => void;
  onRenameProject: () => void;
  onMoveDatasetToCollection: (datasetId: string, newCollection: string) => void;
  onCreateCollection: (collectionName: string) => void;
}

const EditIcon = ({ className, onClick }: { className?: string; onClick?: React.MouseEventHandler<SVGSVGElement> }) => (
    <svg className={className} onClick={onClick} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
);

const ProjectView: React.FC<ProjectViewProps> = ({ project, onSelectVersion, onAddDatasets, onRenameProject, onMoveDatasetToCollection, onCreateCollection }) => {
  const [selectedDatasetForHistory, setSelectedDatasetForHistory] = useState<Dataset | null>(null);
  const [selectedDatasetForMoving, setSelectedDatasetForMoving] = useState<{ dataset: Dataset, collectionName: string } | null>(null);
  const [isCreateCollectionModalOpen, setCreateCollectionModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCollections = useMemo(() => {
    if (!searchQuery.trim()) {
        return project.collections;
    }
    const lowerCaseQuery = searchQuery.toLowerCase();
    
    return project.collections.map(collection => {
        const filteredDatasets = collection.datasets.filter(dataset => 
            dataset.filename.toLowerCase().includes(lowerCaseQuery) ||
            (dataset.tags && dataset.tags.some(tag => tag.toLowerCase().includes(lowerCaseQuery)))
        );
        return { ...collection, datasets: filteredDatasets };
    }).filter(collection => collection.datasets.length > 0);
  }, [project.collections, searchQuery]);

  const totalDatasets = useMemo(() => project.collections.reduce((sum, coll) => sum + coll.datasets.length, 0), [project.collections]);
  const existingCollectionNames = useMemo(() => project.collections.map(c => c.name), [project.collections]);

  return (
    <>
      <div>
        <div className="flex justify-between items-center mb-4">
            <div className="flex items-center space-x-4">
                <h2 className="text-3xl font-bold text-white">{project.name}</h2>
                <EditIcon className="w-6 h-6 text-gray-400 hover:text-white cursor-pointer" onClick={onRenameProject} />
            </div>
            <div className="flex items-center space-x-3">
                <button
                    onClick={() => setCreateCollectionModalOpen(true)}
                    className="px-4 py-2 bg-zinc-700 text-white font-semibold rounded-lg hover:bg-zinc-600 transition-colors duration-200"
                >
                    + New Collection
                </button>
                <button
                    onClick={onAddDatasets}
                    className="px-5 py-2 bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-purple-dark transition-colors duration-200"
                >
                    + Add Datasets
                </button>
            </div>
        </div>
        
        <div className="mb-8">
            <input
                type="text"
                placeholder="Search datasets by name or tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2.5 pl-4 text-white focus:ring-brand-purple focus:border-brand-purple"
            />
        </div>


        {totalDatasets === 0 ? (
          <Card>
            <div className="text-center py-12">
              <h3 className="text-xl font-semibold text-white">No Datasets</h3>
              <p className="text-gray-400 mt-2">This project is empty. Click "Add Datasets" to get started.</p>
            </div>
          </Card>
        ) : (
          <div className="space-y-6">
            {filteredCollections.map((collection: Collection) => (
                <details key={collection.id} open>
                    <summary className="text-lg font-semibold text-white cursor-pointer mb-2 list-none flex items-center">
                        <span className="mr-2 text-purple-400 transform transition-transform duration-200 ">▶</span>
                        {collection.name} ({collection.datasets.length})
                    </summary>
                    <div className="space-y-4 pl-6">
                        {collection.datasets.map((dataset: Dataset) => (
                            <Card key={dataset.id}>
                                <div className="flex justify-between items-center">
                                    <div className="cursor-pointer flex-grow" onClick={() => setSelectedDatasetForHistory(dataset)}>
                                        <p className="font-bold text-white">{dataset.filename}</p>
                                        <div className="flex items-center space-x-2 mt-1">
                                            {dataset.tags?.map(tag => (
                                                <span key={tag} className="text-xs bg-purple-900/50 text-purple-300 px-2 py-0.5 rounded-full">{tag}</span>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex items-center space-x-4 text-sm">
                                        <p className="text-gray-400">{dataset.versions.length} version(s)</p>
                                        <button onClick={() => setSelectedDatasetForMoving({ dataset, collectionName: collection.name })} className="text-gray-400 hover:text-white">Move</button>
                                        <button className="text-red-500 hover:text-red-400">Delete</button>
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>
                </details>
            ))}
            {filteredCollections.length === 0 && searchQuery && (
                <Card>
                    <p className="text-center text-gray-400 py-8">No datasets found for "{searchQuery}".</p>
                </Card>
            )}
          </div>
        )}
      </div>

      {selectedDatasetForHistory && (
        <VersionHistoryModal
            datasetName={selectedDatasetForHistory.filename}
            versions={selectedDatasetForHistory.versions}
            onClose={() => setSelectedDatasetForHistory(null)}
            onSelectVersion={(versionId) => {
                onSelectVersion(selectedDatasetForHistory.id, versionId);
                setSelectedDatasetForHistory(null);
            }}
        />
      )}
      {selectedDatasetForMoving && (
        <MoveToGroupModal
            datasetName={selectedDatasetForMoving.dataset.filename}
            currentGroupName={selectedDatasetForMoving.collectionName}
            existingGroups={existingCollectionNames}
            onClose={() => setSelectedDatasetForMoving(null)}
            onMove={(newCollection) => {
                onMoveDatasetToCollection(selectedDatasetForMoving.dataset.id, newCollection);
                setSelectedDatasetForMoving(null);
            }}
        />
      )}
      {isCreateCollectionModalOpen && (
        <CreateCollectionModal
            existingCollections={existingCollectionNames}
            onClose={() => setCreateCollectionModalOpen(false)}
            onCreate={(collectionName) => {
                onCreateCollection(collectionName);
                setCreateCollectionModalOpen(false);
            }}
        />
      )}
    </>
  );
};

export default ProjectView;