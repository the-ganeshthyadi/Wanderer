import React, { useState, useEffect, useMemo } from 'react';
import { Node } from 'reactflow';
import Card from '../Card';
import { Project } from '../../types';

interface NodeConfigModalProps {
  node: Node;
  schema: { headers: string[], profile: any[] };
  project: Project;
  onClose: () => void;
  onSave: (nodeId: string, config: any) => void;
}

const ControlSelect: React.FC<{ label: string; value: any; onChange: (val: any) => void; options: (string | {label: string, value: string})[]; placeholder?: string; }> = ({ label, value, onChange, options, placeholder }) => (
    <div>
        <label className="block text-sm font-medium text-gray-400 mb-1">{label}</label>
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)} className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white h-10">
            <option value="">{placeholder || 'Select...'}</option>
            {options.map(opt => {
                const val = typeof opt === 'string' ? opt : opt.value;
                const lab = typeof opt === 'string' ? opt : opt.label;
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
            <label className="block text-sm font-medium text-gray-400 mb-2">{label}</label>
            <div className="max-h-48 overflow-y-auto bg-zinc-900 border border-zinc-700 rounded-md p-2 space-y-1">
                {options.map(option => (
                    <label key={option} className="flex items-center space-x-2 p-1.5 rounded-md hover:bg-zinc-800 cursor-pointer">
                        <input type="checkbox" checked={selected.includes(option)} onChange={() => handleToggle(option)} />
                        <span>{option}</span>
                    </label>
                ))}
            </div>
        </div>
    );
};


const NodeConfigModal: React.FC<NodeConfigModalProps> = ({ node, schema, project, onClose, onSave }) => {
  const [config, setConfig] = useState(node.data.config || {});

  const numericColumns = useMemo(() => schema.profile.filter(p => p.type === 'numeric').map(p => p.name), [schema]);
  const categoricalColumns = useMemo(() => schema.profile.filter(p => p.type === 'categorical').map(p => p.name), [schema]);
  const textColumns = useMemo(() => schema.profile.filter(p => p.type === 'text').map(p => p.name), [schema]);
  const dateColumns = useMemo(() => schema.profile.filter(p => p.type === 'date').map(p => p.name), [schema]);

  const allDatasetsInProject = useMemo(() => project.collections.flatMap(c => c.datasets), [project.collections]);
  const targetVersions = useMemo(() => {
    const targetDataset = allDatasetsInProject.find(d => d.id === config.joinTargetDatasetId);
    return targetDataset ? targetDataset.versions : [];
  }, [config.joinTargetDatasetId, allDatasetsInProject]);


  const renderConfigForm = () => {
    switch (node.data.type) {
      case 'missing_values':
        return (
          <div className="space-y-4">
            <ControlSelect 
                label="Target Column" 
                value={config.column} 
                onChange={(val) => setConfig(c => ({...c, column: val}))} 
                options={schema.headers}
                placeholder="All Columns"
            />
            <ControlSelect 
                label="Strategy"
                value={config.strategy || 'drop_row'}
                onChange={(val) => setConfig(c => ({...c, strategy: val}))}
                options={['drop_row', 'fill_mean', 'fill_median', 'fill_constant']}
            />
            {config.strategy === 'fill_constant' && (
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-1">Constant Value</label>
                    <input 
                        type="text"
                        value={config.fillConstant || ''}
                        onChange={e => setConfig(c => ({...c, fillConstant: e.target.value}))}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white"
                    />
                </div>
            )}
          </div>
        );
      case 'drop_column':
        return (
            <MultiSelect
                label="Columns to Drop"
                options={schema.headers}
                selected={config.columnsToDrop || []}
                onChange={(val) => setConfig(c => ({...c, columnsToDrop: val}))}
            />
        );
      case 'rename_column':
        return (
            <div className="space-y-4">
                <ControlSelect label="Column to Rename" value={config.columnToRename} onChange={val => setConfig(c=>({...c, columnToRename: val}))} options={schema.headers} />
                <input type="text" value={config.newColumnName || ''} onChange={e => setConfig(c => ({...c, newColumnName: e.target.value}))} placeholder="New column name" className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" />
            </div>
        );
      case 'outlier_handling':
        return (
            <div className="space-y-4">
                <ControlSelect label="Column" value={config.outlierColumn} onChange={val => setConfig(c=>({...c, outlierColumn: val}))} options={numericColumns} />
                <div className="grid grid-cols-2 gap-2">
                    <input type="number" value={config.outlierLower || ''} onChange={e => setConfig(c => ({...c, outlierLower: e.target.value}))} placeholder="Lower bound (floor)" className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" />
                    <input type="number" value={config.outlierUpper || ''} onChange={e => setConfig(c => ({...c, outlierUpper: e.target.value}))} placeholder="Upper bound (cap)" className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" />
                </div>
            </div>
        );
      case 'custom_formula':
        return (
            <div className="space-y-4">
                <input type="text" value={config.formulaNewColName || ''} onChange={e => setConfig(c => ({...c, formulaNewColName: e.target.value}))} placeholder="New column name" className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" />
                <textarea value={config.formula || ''} onChange={e => setConfig(c => ({...c, formula: e.target.value}))} rows={3} placeholder="e.g., [price] * [quantity]" className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 font-mono text-sm" />
            </div>
        );
      case 'binning':
        return (
            <div className="space-y-4">
                <ControlSelect label="Column to Bin" value={config.binningColumn} onChange={val => setConfig(c=>({...c, binningColumn: val}))} options={numericColumns} />
                <label className="block text-sm font-medium text-gray-400">Number of Bins</label>
                <input type="number" min="2" max="20" value={config.binCount || 5} onChange={e => setConfig(c => ({...c, binCount: Number(e.target.value)}))} className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" />
            </div>
        );
       case 'encoding':
        return (
            <div className="space-y-4">
                <ControlSelect label="Column to Encode" value={config.encodingColumn} onChange={val => setConfig(c => ({...c, encodingColumn: val}))} options={categoricalColumns} />
                <ControlSelect label="Strategy" value={config.encodingStrategy || 'one_hot'} onChange={val => setConfig(c => ({...c, encodingStrategy: val}))} options={['one_hot', 'label']} />
            </div>
        );
       case 'text_cleaning':
        const opts = config.textCleanOptions || { lowercase: true, removeSpecial: false, stripWhitespace: true };
        return (
            <div className="space-y-4">
                <ControlSelect label="Column to Clean" value={config.textCleanColumn} onChange={val => setConfig(c => ({...c, textCleanColumn: val}))} options={textColumns} />
                <div className="space-y-2">
                    <label className="flex items-center text-sm"><input type="checkbox" checked={opts.lowercase} onChange={e => setConfig(c => ({...c, textCleanOptions: {...opts, lowercase: e.target.checked}}))} className="mr-2"/>Lowercase</label>
                    <label className="flex items-center text-sm"><input type="checkbox" checked={opts.stripWhitespace} onChange={e => setConfig(c => ({...c, textCleanOptions: {...opts, stripWhitespace: e.target.checked}}))} className="mr-2"/>Strip whitespace</label>
                    <label className="flex items-center text-sm"><input type="checkbox" checked={opts.removeSpecial} onChange={e => setConfig(c => ({...c, textCleanOptions: {...opts, removeSpecial: e.target.checked}}))} className="mr-2"/>Remove special chars</label>
                </div>
            </div>
        );
      case 'date_transform':
        return (
             <div className="space-y-4">
                <ControlSelect label="Date Column" value={config.dateTransformColumn} onChange={val => setConfig(c => ({...c, dateTransformColumn: val}))} options={dateColumns} />
                <ControlSelect label="Extract" value={config.datePart || 'year'} onChange={val => setConfig(c => ({...c, datePart: val}))} options={['year', 'month', 'weekday']} />
             </div>
        );
       case 'join_datasets':
        return (
            <div className="space-y-4">
                <ControlSelect label="Dataset to Join With" value={config.joinTargetDatasetId} onChange={val => setConfig(c=>({...c, joinTargetDatasetId: val}))} options={allDatasetsInProject.map(d => ({label: d.filename, value: d.id}))} />
                <ControlSelect label="Version" value={config.joinTargetVersionId} onChange={val => setConfig(c=>({...c, joinTargetVersionId: val}))} options={targetVersions.map(v => ({label: v.name, value: v.id}))} />
                <ControlSelect label="Current Dataset Key" value={config.joinKeyCurrent} onChange={val => setConfig(c=>({...c, joinKeyCurrent: val}))} options={schema.headers} />
                <ControlSelect label="Target Dataset Key" value={config.joinKeyTarget} onChange={val => setConfig(c=>({...c, joinKeyTarget: val}))} options={targetVersions.find(v=>v.id === config.joinTargetVersionId)?.headers || []} />
                <ControlSelect label="Join Type" value={config.joinType || 'inner'} onChange={val => setConfig(c=>({...c, joinType: val}))} options={['inner', 'left']} />
            </div>
        );
      default:
        return <p className="text-gray-400">This node has no configurable options.</p>;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-lg" onClick={e => e.stopPropagation()}>
        <Card>
          <h2 className="text-xl font-bold mb-2 text-white">Configure: {node.data.label}</h2>
          <p className="text-sm text-gray-400 mb-6">Set the parameters for this workflow step.</p>
          <div className="my-4">
            {renderConfigForm()}
          </div>
          <div className="mt-8 flex justify-end space-x-3">
            <button onClick={onClose} className="px-4 py-2 text-sm bg-zinc-800 rounded-md hover:bg-zinc-700">Cancel</button>
            <button onClick={() => onSave(node.id, config)} className="px-4 py-2 text-sm bg-brand-purple font-semibold rounded-lg hover:bg-brand-purple-dark">Save Settings</button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default NodeConfigModal;