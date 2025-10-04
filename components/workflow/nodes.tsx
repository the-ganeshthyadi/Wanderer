import React, { memo, useMemo, ReactNode } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Project, Dataset, Version } from '../../types';
import { TableIcon } from '../icons/TableIcon';
import { PythonIcon } from '../icons/PythonIcon';
import { WebhookIcon } from '../icons/WebhookIcon';
import { ChartIcon } from '../icons/ChartIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { CopyIcon } from '../icons/CopyIcon';

const getIcon = (iconName: string) => {
    switch(iconName) {
        case 'TableIcon': return <TableIcon className="w-5 h-5 text-blue-500" />;
        case 'PythonIcon': return <PythonIcon className="w-5 h-h-5 text-yellow-500" />;
        case 'WebhookIcon': return <WebhookIcon className="w-5 h-5 text-indigo-500" />;
        case 'ChartIcon': return <ChartIcon className="w-5 h-5 text-green-500" />;
        default: return <ChartIcon className="w-5 h-5 text-gray-500" />;
    }
}

const handleStyle = {
  width: 10,
  height: 10,
};

// FIX: Added `children: ReactNode` to the props type to resolve type errors.
const CustomNodeWrapper: React.FC<NodeProps & { handles: ('source'|'target')[], children: ReactNode }> = (props) => {
    const { children, selected, data, id, handles } = props;
    
    return (
        <div className={`w-64 bg-light-card dark:bg-dark-card rounded-lg shadow-md border-2 relative ${selected ? 'border-brand-blue dark:border-brand-purple' : 'border-light-border dark:border-dark-border'}`}>
            {selected && (
                <div className="absolute -top-3 right-1 flex space-x-1">
                    {/* FIX: Changed onCopyNode to pass the node `id` instead of the entire `props` object. */}
                    <button onClick={() => data.onCopyNode(id)} title="Copy Node" className="p-1.5 bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md shadow-sm hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary">
                        <CopyIcon className="w-4 h-4 text-light-text-secondary dark:text-dark-text-secondary" />
                    </button>
                    <button onClick={() => data.onDeleteNode(id)} title="Delete Node" className="p-1.5 bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md shadow-sm hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary">
                        <TrashIcon className="w-4 h-4 text-red-500" />
                    </button>
                </div>
            )}
            <div className="p-3 flex items-center space-x-3 border-b border-light-border dark:border-dark-border">
                <div className="w-8 h-8 bg-light-bg dark:bg-dark-bg rounded-md flex items-center justify-center flex-shrink-0">
                    {getIcon(data.icon)}
                </div>
                <p className="font-semibold text-light-text-primary dark:text-dark-text-primary truncate">{data.label}</p>
            </div>
            <div className="p-3 text-sm">
                {children}
            </div>
            <Handle type="target" position={Position.Left} className="dark:bg-dark-bg-secondary dark:border-brand-purple" style={handleStyle} />
            <Handle type="source" position={Position.Right} className="dark:bg-dark-bg-secondary dark:border-brand-purple" style={handleStyle} />
        </div>
    );
};

export const InputNode = memo((props: NodeProps) => {
  const { data, id } = props;
  const { project, onUpdateNodeData, datasetId, versionId } = data;

  const handleDatasetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newDatasetId = e.target.value;
    const dataset = project.collections.flatMap((c: any) => c.datasets).find((d: any) => d.id === newDatasetId);
    if (dataset && dataset.versions.length > 0) {
      const latestVersion = [...dataset.versions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      onUpdateNodeData(id, { datasetId: newDatasetId, versionId: latestVersion.id });
    }
  };

  const handleVersionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onUpdateNodeData(id, { versionId: e.target.value });
  };
  
  const activeDataset: Dataset | undefined = useMemo(() => {
    if (!datasetId) return undefined;
    return project.collections.flatMap((c: any) => c.datasets).find((d: any) => d.id === datasetId);
  }, [project, datasetId]);

  const sortedVersions = useMemo(() => {
    if (!activeDataset) return [];
    return [...activeDataset.versions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [activeDataset]);

  return (
    <CustomNodeWrapper {...props} handles={['source']}>
      <div className="space-y-2">
         <select
            value={datasetId || ''}
            onChange={handleDatasetChange}
            className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-1.5 text-xs text-light-text-primary dark:text-dark-text-primary"
        >
            <option value="" disabled>Select dataset...</option>
            {project.collections.map((collection: any) => (
                <optgroup label={collection.name} key={collection.id}>
                    {collection.datasets.map((d: Dataset) => (
                        <option key={d.id} value={d.id}>{d.filename}</option>
                    ))}
                </optgroup>
            ))}
        </select>
         <select
            value={versionId || ''}
            onChange={handleVersionChange}
            disabled={!activeDataset || sortedVersions.length === 0}
            className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-1.5 text-xs text-light-text-primary dark:text-dark-text-primary"
        >
            {sortedVersions.length > 0 ? sortedVersions.map((v: Version) => (
                <option key={v.id} value={v.id}>{v.name}</option>
            )) : <option>No versions</option>}
        </select>
      </div>
    </CustomNodeWrapper>
  );
});

export const DefaultNode = memo((props: NodeProps) => {
  return (
    <CustomNodeWrapper {...props} handles={['source', 'target']}>
      <p className="text-light-text-secondary dark:text-dark-text-secondary text-xs">Click to configure this node in the settings panel.</p>
    </CustomNodeWrapper>
  );
});