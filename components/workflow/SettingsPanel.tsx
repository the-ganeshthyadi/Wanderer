import React, { useState, useEffect, useMemo } from 'react';
import { Node } from 'reactflow';
import { Project, Workflow, ColumnProfile } from '../../types';

// Replicated from NodeConfigModal to keep it self-contained
const ControlSelect: React.FC<{ label: string; value: any; onChange: (val: any) => void; options: (string | {label: string, value: string})[]; placeholder?: string; }> = ({ label, value, onChange, options, placeholder }) => (
    <div>
        <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">{label}</label>
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary h-10 capitalize">
            <option value="">{placeholder || 'Select...'}</option>
            {options.map(opt => {
                const val = typeof opt === 'string' ? opt : opt.value;
                const lab = typeof opt === 'string' ? opt.replace(/_/g, ' ') : opt.label;
                return <option key={val} value={val}>{lab}</option>
            })}
        </select>
    </div>
);

const MultiSelect: React.FC<{ label: string, options: string[], selected: string[], onChange: (selected: string[]) => void }> = ({ label, options, selected, onChange }) => {
    const handleToggle = (option: string) => {
        const newSelected = new Set(selected);
        if (newSelected.has(option)) {
            newSelected.delete(option);
        } else {
            newSelected.add(option);
        }
        onChange(Array.from(newSelected));
    };

    return (
        <div>
            <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-2">{label}</label>
            <div className="max-h-48 overflow-y-auto bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 space-y-1">
                {options.map(option => (
                    <label key={option} className="flex items-center space-x-2 p-1.5 rounded-md hover:bg-light-border dark:hover:bg-dark-border cursor-pointer">
                        <input type="checkbox" checked={selected.includes(option)} onChange={() => handleToggle(option)} className="form-checkbox h-4 w-4 rounded text-brand-blue focus:ring-brand-blue" />
                        <span className="text-light-text-primary dark:text-dark-text-primary text-sm">{option}</span>
                    </label>
                ))}
            </div>
        </div>
    );
};

interface SettingsPanelProps {
  selectedNode: Node | null;
  onUpdateNodeData: (nodeId: string, newData: any) => void;
  project: Project;
  inputSchema: { headers: string[], profile: ColumnProfile[] } | null;
  workflows: Workflow[];
  activeWorkflow: Workflow | undefined;
  onSelectWorkflow: (id: string | null) => void;
  onSaveWorkflow: (name: string) => void;
  onNewWorkflow: () => void;
  onDeleteWorkflow: () => void;
  onRunWorkflow: () => void;
  isExecuting: boolean;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({
  selectedNode, onUpdateNodeData, project, inputSchema, workflows, activeWorkflow, onSelectWorkflow,
  onSaveWorkflow, onNewWorkflow, onDeleteWorkflow, onRunWorkflow, isExecuting,
}) => {
  const [config, setConfig] = useState<any>({});
  
  useEffect(() => {
    setConfig(selectedNode?.data?.config || {});
  }, [selectedNode]);

  const handleConfigChange = (newConfig: any) => {
    setConfig(newConfig);
    if (selectedNode) {
      onUpdateNodeData(selectedNode.id, { config: newConfig });
    }
  };
  
  const handleSave = () => {
      const name = activeWorkflow?.name || window.prompt("Enter workflow name:", `New Workflow ${workflows.length + 1}`);
      if (name) onSaveWorkflow(name);
  };

  const renderNodeConfig = () => {
    if (!selectedNode) return null;
    if (!inputSchema) return <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">Waiting for input schema...</p>

    const { headers, profile } = inputSchema;
    const numericColumns = profile.filter(p => p.type === 'numeric').map(p => p.name);
    const categoricalColumns = profile.filter(p => p.type === 'categorical').map(p => p.name);
    const textColumns = profile.filter(p => p.type === 'text').map(p => p.name);
    const dateColumns = profile.filter(p => p.type === 'date').map(p => p.name);
    
    const allDatasetsInProject = project.collections.flatMap(c => c.datasets);
    const targetVersions = allDatasetsInProject.find(d => d.id === config.joinTargetDatasetId)?.versions || [];

    switch (selectedNode.data.type) {
        case 'missing_values':
            return ( <div className="space-y-4">
                <ControlSelect label="Target Column" value={config.column} onChange={val => handleConfigChange({...config, column: val})} options={headers} placeholder="All Columns" />
                <ControlSelect label="Strategy" value={config.strategy || 'drop_row'} onChange={val => handleConfigChange({...config, strategy: val})} options={['drop_row', {label: 'Fill with Mean (Numeric only)', value: 'fill_mean'}, {label: 'Fill with Median (Numeric only)', value: 'fill_median'}, 'fill_constant']} />
                {config.strategy === 'fill_constant' && <input type="text" value={config.fillConstant || ''} onChange={e => handleConfigChange({...config, fillConstant: e.target.value})} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2" placeholder="Constant value" />}
            </div>);
        case 'drop_column':
            return <MultiSelect label="Columns to Drop" options={headers} selected={config.columnsToDrop || []} onChange={val => handleConfigChange({...config, columnsToDrop: val})} />;
        case 'rename_column':
            return (<div className="space-y-4">
                <ControlSelect label="Column to Rename" value={config.columnToRename} onChange={val => handleConfigChange({...config, columnToRename: val})} options={headers} />
                <input type="text" value={config.newColumnName || ''} onChange={e => handleConfigChange({...config, newColumnName: e.target.value})} placeholder="New column name" className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2" />
            </div>);
        case 'outlier_handling':
            return (<div className="space-y-4">
                <ControlSelect label="Column" value={config.outlierColumn} onChange={val => handleConfigChange({...config, outlierColumn: val})} options={numericColumns} />
                <div className="grid grid-cols-2 gap-2">
                    <input type="number" value={config.outlierLower || ''} onChange={e => handleConfigChange({...config, outlierLower: e.target.value})} placeholder="Lower bound (floor)" className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2" />
                    <input type="number" value={config.outlierUpper || ''} onChange={e => handleConfigChange({...config, outlierUpper: e.target.value})} placeholder="Upper bound (cap)" className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2" />
                </div>
            </div>);
        case 'custom_formula':
            return ( <div className="space-y-4">
                <input type="text" value={config.formulaNewColName || ''} onChange={e => handleConfigChange({...config, formulaNewColName: e.target.value})} placeholder="New column name" className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2" />
                <textarea value={config.formula || ''} onChange={e => handleConfigChange({...config, formula: e.target.value})} rows={3} placeholder="e.g., [price] * [quantity]" className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 font-mono text-sm" />
            </div>);
        case 'binning':
            return ( <div className="space-y-4">
                <ControlSelect label="Column to Bin" value={config.binningColumn} onChange={val => handleConfigChange({...config, binningColumn: val})} options={numericColumns} />
                <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary">Number of Bins</label>
                <input type="number" min="2" max="20" value={config.binCount || 5} onChange={e => handleConfigChange({...config, binCount: Number(e.target.value)})} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2" />
            </div>);
        case 'encoding':
            return ( <div className="space-y-4">
                <ControlSelect label="Column to Encode" value={config.encodingColumn} onChange={val => handleConfigChange({...config, encodingColumn: val})} options={categoricalColumns} />
                <ControlSelect label="Strategy" value={config.encodingStrategy || 'one_hot'} onChange={val => handleConfigChange({...config, encodingStrategy: val})} options={['one_hot', 'label']} />
            </div>);
        case 'text_cleaning':
            const opts = config.textCleanOptions || { lowercase: true, removeSpecial: false, stripWhitespace: true };
            return ( <div className="space-y-4">
                <ControlSelect label="Column to Clean" value={config.textCleanColumn} onChange={val => handleConfigChange({...config, textCleanColumn: val})} options={textColumns} />
                <div className="space-y-2">
                    <label className="flex items-center text-sm"><input type="checkbox" checked={opts.lowercase} onChange={e => handleConfigChange({...config, textCleanOptions: {...opts, lowercase: e.target.checked}})} className="form-checkbox rounded mr-2"/>Lowercase</label>
                    <label className="flex items-center text-sm"><input type="checkbox" checked={opts.stripWhitespace} onChange={e => handleConfigChange({...config, textCleanOptions: {...opts, stripWhitespace: e.target.checked}})} className="form-checkbox rounded mr-2"/>Strip Whitespace</label>
                    <label className="flex items-center text-sm"><input type="checkbox" checked={opts.removeSpecial} onChange={e => handleConfigChange({...config, textCleanOptions: {...opts, removeSpecial: e.target.checked}})} className="form-checkbox rounded mr-2"/>Remove Special Chars</label>
                </div>
            </div>);
        case 'date_transform':
             return ( <div className="space-y-4">
                <ControlSelect label="Date Column" value={config.dateTransformColumn} onChange={val => handleConfigChange({...config, dateTransformColumn: val})} options={dateColumns} />
                <ControlSelect label="Extract" value={config.datePart || 'year'} onChange={val => handleConfigChange({...config, datePart: val})} options={['year', 'month', 'weekday']} />
             </div>);
        case 'join_datasets':
             return ( <div className="space-y-4">
                <ControlSelect label="Dataset to Join With" value={config.joinTargetDatasetId} onChange={val => handleConfigChange({...config, joinTargetDatasetId: val, joinTargetVersionId: null, joinKeyTarget: null})} options={allDatasetsInProject.map(d => ({label: d.filename, value: d.id}))} />
                <ControlSelect label="Version" value={config.joinTargetVersionId} onChange={val => handleConfigChange({...config, joinTargetVersionId: val, joinKeyTarget: null})} options={targetVersions.map(v => ({label: v.name, value: v.id}))} />
                <ControlSelect label="Current Dataset Key" value={config.joinKeyCurrent} onChange={val => handleConfigChange({...config, joinKeyCurrent: val})} options={headers} />
                <ControlSelect label="Target Dataset Key" value={config.joinKeyTarget} onChange={val => handleConfigChange({...config, joinKeyTarget: val})} options={targetVersions.find(v=>v.id === config.joinTargetVersionId)?.headers || []} />
                <ControlSelect label="Join Type" value={config.joinType || 'inner'} onChange={val => handleConfigChange({...config, joinType: val})} options={['inner', 'left']} />
             </div>);
        default:
            return <p className="text-light-text-secondary dark:text-dark-text-secondary text-sm">This node has no specific configuration.</p>
    }
  };
  
  return (
    <aside className="w-96 bg-light-card dark:bg-dark-card border-l border-light-border dark:border-dark-border p-4 flex-shrink-0 flex flex-col">
        <div className="flex-grow overflow-y-auto -mr-4 pr-4">
            {selectedNode ? (
                <div>
                    <h3 className="text-lg font-bold text-light-text-primary dark:text-dark-text-primary mb-1">{selectedNode.data.label}</h3>
                    <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-4">Node ID: <span className="font-mono text-xs">{selectedNode.id}</span></p>
                    {renderNodeConfig()}
                </div>
            ) : (
                <div>
                    <h3 className="text-lg font-bold text-light-text-primary dark:text-dark-text-primary mb-4">Workflow Settings</h3>
                    <div className="space-y-4">
                        <ControlSelect label="Active Workflow" value={activeWorkflow?.id} onChange={onSelectWorkflow} options={workflows.map(w => ({label: w.name, value: w.id}))} placeholder="Select a workflow..." />
                        <div>
                            <button onClick={onNewWorkflow} className="w-full text-sm p-2 bg-light-bg-secondary dark:bg-dark-bg-secondary hover:bg-light-border dark:hover:bg-dark-border border border-light-border dark:border-dark-border rounded-lg">Create New Workflow</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
        
        <div className="flex-shrink-0 pt-4 border-t border-light-border dark:border-dark-border space-y-3">
             <div className="flex items-center space-x-2">
                <button onClick={handleSave} className="flex-1 text-sm p-2 bg-light-bg-secondary dark:bg-dark-bg-secondary hover:bg-light-border dark:hover:bg-dark-border border border-light-border dark:border-dark-border rounded-lg">Save</button>
                {activeWorkflow && <button onClick={onDeleteWorkflow} className="flex-1 text-sm p-2 bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20 border border-red-200 dark:border-red-500/20 rounded-lg">Delete</button>}
             </div>
             <button onClick={onRunWorkflow} disabled={!activeWorkflow || isExecuting} className="w-full p-2 bg-brand-blue dark:bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-blue-dark dark:hover:bg-brand-purple-dark disabled:opacity-50">
                {isExecuting ? 'Running...' : 'Run Workflow'}
             </button>
        </div>
    </aside>
  );
};

export default SettingsPanel;