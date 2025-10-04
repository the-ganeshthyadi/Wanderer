import React, { useState } from 'react';
import { SearchIcon } from '../icons/SearchIcon';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { TableIcon } from '../icons/TableIcon';
import { PythonIcon } from '../icons/PythonIcon';
import { WebhookIcon } from '../icons/WebhookIcon';
import { ChartIcon } from '../icons/ChartIcon';

const PALETTE_ITEMS = [
  {
    category: 'Functions',
    nodes: [
      { type: 'datasetInput', label: 'Load Dataset', icon: <TableIcon className="w-6 h-6 text-blue-500" />, data: { nodeType: 'datasetInput', label: 'Load Dataset', icon: 'TableIcon' } },
      { type: 'remove_duplicates', label: 'Remove Duplicates', icon: <ChartIcon className="w-6 h-6 text-green-500" />, data: { type: 'remove_duplicates', label: 'Remove Duplicates', icon: 'ChartIcon' } },
      { type: 'missing_values', label: 'Handle Missing', icon: <ChartIcon className="w-6 h-6 text-green-500" />, data: { type: 'missing_values', label: 'Handle Missing', icon: 'ChartIcon' } },
      { type: 'outlier_handling', label: 'Handle Outliers', icon: <ChartIcon className="w-6 h-6 text-green-500" />, data: { type: 'outlier_handling', label: 'Handle Outliers', icon: 'ChartIcon' } },
    ],
  },
  {
    category: 'Stores & Utility',
    nodes: [
      { type: 'drop_column', label: 'Drop Column(s)', icon: <PythonIcon className="w-6 h-6 text-yellow-500" />, data: { type: 'drop_column', label: 'Drop Column(s)', icon: 'PythonIcon' } },
      { type: 'rename_column', label: 'Rename Column', icon: <PythonIcon className="w-6 h-6 text-yellow-500" />, data: { type: 'rename_column', label: 'Rename Column', icon: 'PythonIcon' } },
      { type: 'custom_formula', label: 'Custom Formula', icon: <PythonIcon className="w-6 h-6 text-yellow-500" />, data: { type: 'custom_formula', label: 'Custom Formula', icon: 'PythonIcon' } },
      { type: 'join_datasets', label: 'Join Datasets', icon: <WebhookIcon className="w-6 h-6 text-indigo-500" />, data: { type: 'join_datasets', label: 'Join Datasets', icon: 'WebhookIcon' } },
      { type: 'binning', label: 'Binning', icon: <ChartIcon className="w-6 h-6 text-green-500" />, data: { type: 'binning', label: 'Binning', icon: 'ChartIcon' } },
      { type: 'encoding', label: 'Encode', icon: <ChartIcon className="w-6 h-6 text-green-500" />, data: { type: 'encoding', label: 'Encode', icon: 'ChartIcon' } },
      { type: 'text_cleaning', label: 'Clean Text', icon: <PythonIcon className="w-6 h-6 text-yellow-500" />, data: { type: 'text_cleaning', label: 'Clean Text', icon: 'PythonIcon' } },
      { type: 'date_transform', label: 'Date Transform', icon: <PythonIcon className="w-6 h-6 text-yellow-500" />, data: { type: 'date_transform', label: 'Date Transform', icon: 'PythonIcon' } },
    ]
  }
];

const CollapsibleSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div>
      <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center py-2 text-sm font-semibold text-light-text-secondary dark:text-dark-text-secondary">
        {title}
        <ChevronDownIcon className={`w-5 h-5 transition-transform ${isOpen ? '' : '-rotate-90'}`} />
      </button>
      {isOpen && <div className="space-y-2 py-2">{children}</div>}
    </div>
  );
};

const NodePalette: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');

  const onDragStart = (event: React.DragEvent, nodeType: string, nodeData: any) => {
    event.dataTransfer.setData('application/reactflow-node-type', nodeType);
    event.dataTransfer.setData('application/reactflow-node-data', JSON.stringify(nodeData));
    event.dataTransfer.effectAllowed = 'move';
  };

  const filteredItems = PALETTE_ITEMS.map(category => ({
    ...category,
    nodes: category.nodes.filter(node => node.label.toLowerCase().includes(searchQuery.toLowerCase()))
  })).filter(category => category.nodes.length > 0);

  return (
    <aside className="w-80 bg-light-card dark:bg-dark-card border-r border-light-border dark:border-dark-border p-4 flex-shrink-0 flex flex-col">
      <div className="relative mb-4 flex-shrink-0">
        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-light-text-secondary dark:text-dark-text-secondary" />
        <input
          type="text"
          placeholder="Search components"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-lg pl-10 pr-4 py-2 text-light-text-primary dark:text-dark-text-primary focus:ring-2 focus:ring-brand-blue"
        />
      </div>
      <div className="flex-grow overflow-y-auto -mr-4 pr-4">
        {filteredItems.map(category => (
          <CollapsibleSection key={category.category} title={category.category}>
            {category.nodes.map(node => (
              <div
                key={node.type}
                className="p-3 bg-light-card dark:bg-dark-card-secondary rounded-lg cursor-grab border-2 border-transparent hover:border-brand-blue flex items-center space-x-3 transition-colors"
                onDragStart={(event) => onDragStart(event, node.data.nodeType || 'default', node.data)}
                draggable
              >
                <div className="w-10 h-10 bg-light-bg-secondary dark:bg-dark-bg rounded-md flex items-center justify-center">
                    {node.icon}
                </div>
                <div>
                    <p className="font-semibold text-light-text-primary dark:text-dark-text-primary">{node.label}</p>
                    <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">Description text</p>
                </div>
              </div>
            ))}
          </CollapsibleSection>
        ))}
      </div>
    </aside>
  );
};

export default NodePalette;