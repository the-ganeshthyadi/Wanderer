import React from 'react';
import { Workflow } from '../../types';

interface WorkflowControlsProps {
  workflows: Workflow[];
  activeWorkflow: Workflow | undefined;
  onSelectWorkflow: (id: string | null) => void;
  onSave: (name: string) => void;
  onNew: () => void;
  onDelete: () => void;
  onRun: () => void;
  isExecuting: boolean;
}

const WorkflowControls: React.FC<WorkflowControlsProps> = ({
  workflows,
  activeWorkflow,
  onSelectWorkflow,
  onSave,
  onNew,
  onDelete,
  onRun,
  isExecuting,
}) => {
  const handleSave = () => {
    const name = activeWorkflow?.name || window.prompt("Enter workflow name:", `New Workflow ${workflows.length + 1}`);
    if (name) {
      onSave(name);
    }
  };

  return (
    <div className="p-3 border-b border-dark-border flex-shrink-0 flex justify-between items-center bg-dark-bg">
      <div className="flex items-center space-x-4">
        <h3 className="text-lg font-bold text-white">Workflow</h3>
        <select
          value={activeWorkflow?.id || ''}
          onChange={(e) => onSelectWorkflow(e.target.value)}
          className="w-64 bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white focus:ring-brand-purple focus:border-brand-purple"
          disabled={workflows.length === 0}
        >
          <option value="" disabled>{workflows.length > 0 ? 'Select a workflow...' : 'No workflows created'}</option>
          {workflows.map(wf => (
            <option key={wf.id} value={wf.id}>{wf.name}</option>
          ))}
        </select>
        <button onClick={onNew} className="text-sm px-3 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-md">New</button>
      </div>
      <div className="flex items-center space-x-3">
        {activeWorkflow && <button onClick={onDelete} className="text-sm px-3 py-2 text-red-400 hover:bg-red-900/50 rounded-md">Delete</button>}
        <button onClick={handleSave} className="text-sm px-3 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-md">Save</button>
        <button
          onClick={onRun}
          disabled={!activeWorkflow || isExecuting}
          className="px-4 py-2 bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-purple-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isExecuting ? 'Running...' : 'Run Workflow'}
        </button>
      </div>
    </div>
  );
};

export default WorkflowControls;