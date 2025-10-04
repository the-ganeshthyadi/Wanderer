import React, { useState, useMemo, useEffect } from 'react';
import { Project, Dataset, Collection } from '../types';
import Card from './Card';
import VersionHistoryModal from './VersionHistoryModal';
import MoveToGroupModal from './MoveToGroupModal';
import CreateCollectionModal from './CreateCollectionModal';
import AddTagsModal from './AddTagsModal';
import { FolderIcon } from './icons/FolderIcon';
import { FileIcon } from './icons/FileIcon';
import { MoreVerticalIcon } from './icons/MoreVerticalIcon';


interface ProjectViewProps {
  project: Project;
  onAddDatasets: () => void;
  onMoveDatasetToCollection: (datasetId: string, newCollection: string) => void;
  onCreateCollection: (collectionName: string) => void;
  onDeleteDatasets: (datasetIds: string[]) => void;
  onUpdateTags: (datasetIds:string[], tags: string[], mode: 'append' | 'set') => void;
}

const ProjectView: React.FC<ProjectViewProps> = ({ 
    project, 
    onAddDatasets, 
    onMoveDatasetToCollection, 
    onCreateCollection,
    onDeleteDatasets,
    onUpdateTags
}) => {
  const [selectedDatasetForHistory, setSelectedDatasetForHistory] = useState<Dataset | null>(null);
  const [selectedDatasetForMoving, setSelectedDatasetForMoving] = useState<{ dataset: Dataset, collectionName: string } | null>(null);
  const [isCreateCollectionModalOpen, setCreateCollectionModalOpen] = useState(false);
  const [isAddTagsModalOpen, setAddTagsModalOpen] = useState(false);
  const [datasetsForTagging, setDatasetsForTagging] = useState<Dataset[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [draggedOverCollectionId, setDraggedOverCollectionId] = useState<string | null>(null);
  const [selectedDatasetIds, setSelectedDatasetIds] = useState<Set<string>>(new Set());
  const [activeMenuDatasetId, setActiveMenuDatasetId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<'bottom' | 'top'>('bottom');


  useEffect(() => {
    if (project.collections.length > 0) {
      const activeCollectionStillExists = project.collections.some(c => c.id === activeCollectionId);
      if (!activeCollectionId || !activeCollectionStillExists) {
        setActiveCollectionId(project.collections[0].id);
      }
    } else {
      setActiveCollectionId(null);
    }
    // Reset selection when project data changes
    setSelectedDatasetIds(new Set());
  }, [project, activeCollectionId]);

  const handleMenuToggle = (e: React.MouseEvent, datasetId: string) => {
    if (activeMenuDatasetId === datasetId) {
      setActiveMenuDatasetId(null);
      return;
    }
    
    const button = e.currentTarget;
    const buttonRect = button.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    
    // Check if there's enough space below for the menu (approx height 120px)
    if (buttonRect.bottom + 120 > viewportHeight) {
      setMenuPosition('top');
    } else {
      setMenuPosition('bottom');
    }
    setActiveMenuDatasetId(datasetId);
  };


  const handleSelectDataset = (datasetId: string) => {
    setSelectedDatasetIds(prev => {
        const newSet = new Set(prev);
        if (newSet.has(datasetId)) {
            newSet.delete(datasetId);
        } else {
            newSet.add(datasetId);
        }
        return newSet;
    });
  };

  const handleDatasetDelete = (dataset: Dataset) => {
    if (window.confirm(`Are you sure you want to delete the dataset "${dataset.filename}"? This is irreversible.`)) {
        onDeleteDatasets([dataset.id]);
    }
    setActiveMenuDatasetId(null);
  };

  const handleBulkDelete = () => {
    if (window.confirm(`Are you sure you want to delete ${selectedDatasetIds.size} selected datasets? This is irreversible.`)) {
       onDeleteDatasets(Array.from(selectedDatasetIds));
       setSelectedDatasetIds(new Set());
   }
  }

    const openTagEditorForSingle = (dataset: Dataset) => {
        setDatasetsForTagging([dataset]);
        setAddTagsModalOpen(true);
        setActiveMenuDatasetId(null);
    };

    const openTagEditorForBulk = () => {
        const allDatasets = project.collections.flatMap(c => c.datasets);
        const selected = allDatasets.filter(d => selectedDatasetIds.has(d.id));
        setDatasetsForTagging(selected);
        setAddTagsModalOpen(true);
    };

  const filteredCollections = useMemo(() => {
    if (!searchQuery.trim()) return project.collections;
    const lowerCaseQuery = searchQuery.toLowerCase();
    
    return project.collections.map(collection => {
        const filteredDatasets = collection.datasets.filter(dataset => 
            dataset.filename.toLowerCase().includes(lowerCaseQuery) ||
            (dataset.tags && dataset.tags.some(tag => tag.toLowerCase().includes(lowerCaseQuery)))
        );
        return { ...collection, datasets: filteredDatasets };
    }).filter(collection => collection.datasets.length > 0);
  }, [project.collections, searchQuery]);

  const activeCollection = useMemo(() => {
    if (!activeCollectionId) return null;
    return project.collections.find(c => c.id === activeCollectionId);
  }, [project.collections, activeCollectionId]);
  
  const datasetsToDisplay = useMemo(() => {
      const collectionInFilteredList = filteredCollections.find(c => c.id === activeCollectionId);
      return collectionInFilteredList ? collectionInFilteredList.datasets : [];
  }, [filteredCollections, activeCollectionId]);


  const totalDatasets = useMemo(() => project.collections.reduce((sum, coll) => sum + coll.datasets.length, 0), [project.collections]);
  const existingCollectionNames = useMemo(() => project.collections.map(c => c.name), [project.collections]);
  
  const handleDragStart = (e: React.DragEvent, datasetId: string) => {
    e.dataTransfer.setData("application/vnd.dataset.id", datasetId);
    e.dataTransfer.effectAllowed = "move";
  };
  
  const handleDrop = (e: React.DragEvent, newCollectionName: string) => {
    e.preventDefault();
    const datasetId = e.dataTransfer.getData("application/vnd.dataset.id");
    if (datasetId) {
        onMoveDatasetToCollection(datasetId, newCollectionName);
    }
    setDraggedOverCollectionId(null);
  };
  
  const handleDragOver = (e: React.DragEvent, collectionId: string) => {
    e.preventDefault();
    setDraggedOverCollectionId(collectionId);
  };


  return (
    <>
      <div className="flex flex-col h-full" onClick={() => activeMenuDatasetId && setActiveMenuDatasetId(null)}>
        <div className="mb-6 flex-shrink-0">
            <input
                type="text"
                placeholder="Search datasets by name or tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md p-2.5 pl-4 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:border-brand-blue"
            />
        </div>

        <div className="flex-grow flex gap-6 overflow-hidden">
            <aside className="w-1/4 flex flex-col bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg p-3">
                <h3 className="text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary uppercase tracking-wider px-2 mb-3">Collections</h3>
                <div className="flex-grow overflow-y-auto pr-1">
                  {filteredCollections.map(collection => (
                      <div
                          key={collection.id}
                          onClick={() => setActiveCollectionId(collection.id)}
                          onDrop={(e) => handleDrop(e, collection.name)}
                          onDragOver={(e) => handleDragOver(e, collection.id)}
                          onDragLeave={() => setDraggedOverCollectionId(null)}
                          className={`flex items-center space-x-3 px-3 py-2 rounded-md cursor-pointer mb-1 transition-all duration-200 border
                              ${activeCollectionId === collection.id ? 'bg-brand-blue/10 dark:bg-brand-purple/20 text-brand-blue dark:text-white border-brand-blue/50 dark:border-brand-purple/50' : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary hover:text-light-text-primary dark:hover:text-white border-transparent'}
                              ${draggedOverCollectionId === collection.id ? 'border-brand-blue dark:border-brand-purple' : ''}
                          `}
                      >
                          <FolderIcon className="w-5 h-5" />
                          <span className="flex-grow truncate">{collection.name}</span>
                          <span className="text-xs bg-light-bg-secondary dark:bg-dark-border px-1.5 py-0.5 rounded">{collection.datasets.length}</span>
                      </div>
                  ))}
                   {filteredCollections.length === 0 && searchQuery && (
                      <p className="text-center text-xs text-light-text-secondary dark:text-dark-text-secondary py-4 px-2">No matching collections found.</p>
                  )}
                </div>
                <button
                    onClick={() => setCreateCollectionModalOpen(true)}
                    className="mt-3 w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary text-light-text-primary dark:text-dark-text-primary font-semibold rounded-lg hover:bg-light-border dark:hover:bg-dark-border transition-colors duration-200"
                >
                    + New Collection
                </button>
            </aside>
            
            <main className="flex-1 flex flex-col bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg">
                {activeCollection ? (
                  <>
                    <div className="flex justify-between items-center p-4 border-b border-light-border dark:border-dark-border flex-shrink-0">
                      <h3 className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary truncate">{activeCollection.name}</h3>
                      <button onClick={onAddDatasets} className="px-4 py-2 bg-brand-blue dark:bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-blue-dark dark:hover:bg-brand-purple-dark transition-colors duration-200 text-sm whitespace-nowrap">
                          + Add Datasets
                      </button>
                    </div>
                    {selectedDatasetIds.size > 0 && (
                        <div className="p-3 bg-light-bg-secondary dark:bg-dark-bg-secondary border-b border-light-border dark:border-dark-border flex justify-between items-center animate-fade-in">
                            <p className="text-sm font-semibold text-light-text-primary dark:text-dark-text-primary">{selectedDatasetIds.size} dataset(s) selected</p>
                            <div className="flex items-center space-x-3">
                                <button onClick={openTagEditorForBulk} className="text-sm text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary">Add Tags</button>
                                <button onClick={handleBulkDelete} className="text-sm text-red-500 hover:text-red-400">Delete</button>
                            </div>
                        </div>
                    )}
                    {datasetsToDisplay.length > 0 ? (
                      <div className="flex-grow overflow-y-auto p-4 space-y-3 min-h-0">
                          {datasetsToDisplay.map(dataset => (
                              <Card 
                                  key={dataset.id} 
                                  draggable={true}
                                  onDragStart={(e) => handleDragStart(e, dataset.id)}
                                  onMouseLeave={() => setActiveMenuDatasetId(null)}
                                  className="bg-light-card-secondary dark:bg-dark-bg-secondary border-light-border dark:border-dark-border hover:border-brand-blue dark:hover:border-brand-purple/50 cursor-grab active:cursor-grabbing group"
                              >
                                  <div className="flex justify-between items-center">
                                      <div className="flex items-center space-x-4 flex-grow">
                                          <input type="checkbox" checked={selectedDatasetIds.has(dataset.id)} onChange={() => handleSelectDataset(dataset.id)} className="ml-2" />
                                          <div onClick={() => setSelectedDatasetForHistory(dataset)} className="flex items-center space-x-4 flex-grow cursor-pointer">
                                              <FileIcon className="w-6 h-6 text-light-text-secondary dark:text-dark-text-secondary"/>
                                              <div>
                                                <p className="font-bold text-light-text-primary dark:text-dark-text-primary">{dataset.filename}</p>
                                                <div className="flex items-center space-x-2 mt-1">
                                                    {dataset.tags?.map(tag => (
                                                        <span key={tag} className="text-xs bg-brand-blue/10 dark:bg-purple-900/50 text-brand-blue-dark dark:text-purple-300 px-2 py-0.5 rounded-full">{tag}</span>
                                                    ))}
                                                </div>
                                              </div>
                                          </div>
                                      </div>
                                      <div className="flex items-center space-x-4 text-sm">
                                          <p className="text-light-text-secondary dark:text-dark-text-secondary">{dataset.versions.length} version(s)</p>
                                           <div className="relative opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={(e) => { e.stopPropagation(); handleMenuToggle(e, dataset.id); }} className="p-1 rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary">
                                                    <MoreVerticalIcon className="w-5 h-5 text-light-text-secondary dark:text-dark-text-secondary" />
                                                </button>
                                                {activeMenuDatasetId === dataset.id && (
                                                    <div 
                                                      className={`absolute right-0 w-48 bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md shadow-lg z-20 py-1 ${menuPosition === 'bottom' ? 'mt-2 top-full' : 'bottom-full mb-2'}`}
                                                      onClick={e => e.stopPropagation()}
                                                    >
                                                        <a onClick={() => openTagEditorForSingle(dataset)} className="block px-4 py-2 text-sm text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary cursor-pointer">Add/Edit Tags</a>
                                                        <a onClick={() => { setSelectedDatasetForMoving({ dataset, collectionName: activeCollection.name }); setActiveMenuDatasetId(null); }} className="block px-4 py-2 text-sm text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary cursor-pointer">Move</a>
                                                        <a onClick={() => handleDatasetDelete(dataset)} className="block px-4 py-2 text-sm text-red-500 hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary cursor-pointer">Delete</a>
                                                    </div>
                                                )}
                                           </div>
                                      </div>
                                  </div>
                              </Card>
                          ))}
                      </div>
                    ) : (
                      <div className="flex-grow flex items-center justify-center text-center">
                          <div>
                            <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">No Datasets Found</h4>
                            <p className="text-light-text-secondary dark:text-dark-text-secondary mt-1">
                                {searchQuery ? `No datasets in this collection match your search.` : `This collection is empty.`}
                            </p>
                          </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex-grow flex items-center justify-center text-center">
                    {totalDatasets === 0 ? (
                      <div>
                        <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">Project is Empty</h3>
                        <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Create a collection and add some datasets to get started.</p>
                      </div>
                    ) : (
                      <div>
                        <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">Select a Collection</h3>
                        <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Choose a collection from the left to view its datasets.</p>
                      </div>
                    )}
                  </div>
                )}
            </main>
        </div>
      </div>

      {selectedDatasetForHistory && (
        <VersionHistoryModal
            datasetName={selectedDatasetForHistory.filename}
            versions={selectedDatasetForHistory.versions}
            onClose={() => setSelectedDatasetForHistory(null)}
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
      {isAddTagsModalOpen && (
        <AddTagsModal
            datasetCount={datasetsForTagging.length}
            initialTags={datasetsForTagging.length === 1 ? datasetsForTagging[0].tags : undefined}
            onClose={() => {
              setAddTagsModalOpen(false);
              setDatasetsForTagging([]);
            }}
            onSave={(tags) => {
                const mode = datasetsForTagging.length === 1 ? 'set' : 'append';
                const idsToUpdate = datasetsForTagging.map(d => d.id);
                onUpdateTags(idsToUpdate, tags, mode);

                setAddTagsModalOpen(false);
                setDatasetsForTagging([]);
                setSelectedDatasetIds(new Set());
                setActiveMenuDatasetId(null);
            }}
        />
      )}
    </>
  );
};

export default ProjectView;