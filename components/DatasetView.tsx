
import React, { useState, useEffect, useMemo } from 'react';
import { Project, Dataset, Version, ColumnProfile, Goal, GoalType, GoalAggregation } from '../types';
import Card from './Card';
import { fs } from '../lib/file-system';
import { profileCsv } from '../lib/api';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { GoalIcon } from './icons/GoalIcon';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, TimeScale, PointElement,
  LineElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import 'chartjs-adapter-date-fns';
import { ExpandIcon } from './icons/ExpandIcon';
import { XIcon } from './icons/XIcon';

ChartJS.register(
  CategoryScale, LinearScale, TimeScale, PointElement, LineElement,
  Title, Tooltip, Legend, Filler
);

interface LoadedVersionData {
    profile: ColumnProfile[];
    data: Record<string, any>[];
}

const CHART_COLORS = ['#8B5CF6', '#EC4899', '#22D3EE', '#FBBF24', '#34D399', '#A78BFA'];

// --- Sub-Components ---

const ControlSelect: React.FC<{ label: string; value: any; onChange: (val: any) => void; options: (string|{label: string, value: string})[]; placeholder?: string; required?: boolean; }> = ({ label, value, onChange, options, placeholder, required }) => (
    <div>
        <label className="block text-sm font-medium text-gray-400 mb-1">{label} {required && <span className="text-red-400">*</span>}</label>
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)}
            className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white focus:ring-brand-purple focus:border-brand-purple h-10 capitalize">
            <option value="">{placeholder || 'Select...'}</option>
            {options.map(opt => {
                const val = typeof opt === 'string' ? opt : opt.value;
                const lab = typeof opt === 'string' ? opt.replace(/_/g, ' ') : opt.label;
                return <option key={val} value={val}>{lab}</option>
            })}
        </select>
    </div>
);

const ProgressBar: React.FC<{ progress: number; label: string }> = ({ progress, label }) => (
    <div className="w-full bg-zinc-700 rounded-full h-2.5">
        <div className="bg-brand-purple h-2.5 rounded-full" style={{ width: `${progress}%` }} title={label}></div>
    </div>
);

const CreateGoalModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onSave: (goal: Goal) => void;
    numericColumns: string[];
    categoricalColumns: string[];
    existingGoal?: Goal | null;
    datasetId: string | null;
}> = ({ isOpen, onClose, onSave, numericColumns, categoricalColumns, existingGoal, datasetId }) => {
    const [name, setName] = useState('');
    const [metricColumn, setMetricColumn] = useState<string | null>(null);
    const [aggregation, setAggregation] = useState<GoalAggregation>('average');
    const [goalType, setGoalType] = useState<GoalType>('greater_than');
    const [targetValue, setTargetValue] = useState<number | string>('');
    const [targetValueUpper, setTargetValueUpper] = useState<number | string>('');
    const [groupByColumn, setGroupByColumn] = useState<string | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (existingGoal) {
            setName(existingGoal.name);
            setMetricColumn(existingGoal.metricColumn);
            setAggregation(existingGoal.aggregation);
            setGoalType(existingGoal.goalType);
            setTargetValue(existingGoal.targetValue);
            setTargetValueUpper(existingGoal.targetValueUpper ?? '');
            setGroupByColumn(existingGoal.groupByColumn ?? null);
        } else {
            // Reset form
            setName('');
            setMetricColumn(null);
            setAggregation('average');
            setGoalType('greater_than');
            setTargetValue('');
            setTargetValueUpper('');
            setGroupByColumn(null);
        }
    }, [existingGoal, isOpen]);

    const handleSave = () => {
        setError('');
        if (!name || !metricColumn || targetValue === '') {
            setError('Please fill all required fields.'); return;
        }
        if (!datasetId) {
            setError('Internal error: Cannot save goal without a selected dataset.');
            return;
        }
        const parsedTarget = parseFloat(String(targetValue));
        if (isNaN(parsedTarget)) {
            setError('Target value must be a number.'); return;
        }
        let parsedUpperTarget;
        if (goalType === 'in_range') {
            if (targetValueUpper === '') { setError('Upper bound is required for a range goal.'); return; }
            parsedUpperTarget = parseFloat(String(targetValueUpper));
            if (isNaN(parsedUpperTarget)) { setError('Upper bound must be a number.'); return; }
            if (parsedUpperTarget <= parsedTarget) { setError('Upper bound must be greater than lower bound.'); return; }
        }

        const goal: Goal = {
            id: existingGoal?.id || `goal-${Date.now()}`,
            datasetId,
            name, metricColumn, aggregation, goalType,
            targetValue: parsedTarget,
            targetValueUpper: parsedUpperTarget,
            groupByColumn
        };
        onSave(goal);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
            <div className="w-full max-w-lg" onClick={e => e.stopPropagation()}>
                <Card>
                    <h2 className="text-xl font-bold mb-4 text-white">{existingGoal ? 'Edit Goal' : 'Create New Goal'}</h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-1">Goal Name <span className="text-red-400">*</span></label>
                            <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" placeholder="e.g., Increase Average Score"/>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <ControlSelect label="Metric" required value={metricColumn} onChange={setMetricColumn} options={numericColumns} />
                            <ControlSelect label="Aggregation" required value={aggregation} onChange={setAggregation} options={['average', 'sum', 'min', 'max', 'count']} />
                        </div>
                        <div className="grid grid-cols-2 gap-4 items-end">
                            <ControlSelect label="Condition" required value={goalType} onChange={setGoalType} options={[
                                {label: 'Greater than or equal to', value: 'greater_than'},
                                {label: 'Less than or equal to', value: 'less_than'},
                                {label: 'In range', value: 'in_range'}
                            ]} />
                            {goalType === 'in_range' ? (
                                <div className="flex items-center gap-2">
                                    <input type="number" value={targetValue} onChange={e => setTargetValue(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" placeholder="Lower"/>
                                    <span className="text-gray-400">to</span>
                                    <input type="number" value={targetValueUpper} onChange={e => setTargetValueUpper(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" placeholder="Upper"/>
                                </div>
                            ) : (
                                <input type="number" value={targetValue} onChange={e => setTargetValue(e.target.value)} className="w-full bg-zinc-900 border border-zinc-700 rounded-md p-2 text-white" placeholder="Target Value"/>
                            )}
                        </div>
                         <ControlSelect label="Group By (Optional)" value={groupByColumn} onChange={setGroupByColumn} options={categoricalColumns} placeholder="Track for all data"/>
                    </div>
                    {error && <p className="text-red-400 text-sm mt-4">{error}</p>}
                    <div className="mt-8 flex justify-end space-x-3">
                        <button onClick={onClose} className="px-4 py-2 text-sm bg-zinc-800 rounded-md hover:bg-zinc-700">Cancel</button>
                        <button onClick={handleSave} className="px-4 py-2 text-sm bg-brand-purple font-semibold rounded-lg hover:bg-brand-purple-dark">{existingGoal ? 'Save Changes' : 'Create Goal'}</button>
                    </div>
                </Card>
            </div>
        </div>
    );
};

const GoalCard: React.FC<{
    goal: Goal,
    data: any[],
    onDelete: () => void,
    onEdit: () => void,
    dateColumns: string[]
}> = ({ goal, data, onDelete, onEdit, dateColumns }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    const progressData = useMemo(() => {
        const groups = new Map<string, number[]>();
        data.forEach(row => {
            const metricValue = parseFloat(row[goal.metricColumn]);
            if (isNaN(metricValue)) return;
            const groupKey = goal.groupByColumn ? String(row[goal.groupByColumn] ?? 'N/A') : 'Overall';
            if (!groups.has(groupKey)) groups.set(groupKey, []);
            groups.get(groupKey)!.push(metricValue);
        });

        return Array.from(groups.entries()).map(([name, values]) => {
            let currentValue: number;
            switch (goal.aggregation) {
                case 'sum': currentValue = values.reduce((a, b) => a + b, 0); break;
                case 'average': currentValue = values.reduce((a, b) => a + b, 0) / values.length; break;
                case 'min': currentValue = Math.min(...values); break;
                case 'max': currentValue = Math.max(...values); break;
                case 'count': currentValue = values.length; break;
            }

            let progress = 0;
            let status: 'Met' | 'Not Met' | 'N/A' = 'Not Met';
            switch (goal.goalType) {
                case 'greater_than':
                    progress = Math.min(100, (currentValue / goal.targetValue) * 100);
                    if (currentValue >= goal.targetValue) status = 'Met';
                    break;
                case 'less_than':
                    progress = currentValue <= goal.targetValue ? 100 : (goal.targetValue / currentValue) * 100;
                    if (currentValue <= goal.targetValue) status = 'Met';
                    break;
                case 'in_range':
                    if (currentValue >= goal.targetValue && currentValue <= goal.targetValueUpper!) {
                        progress = 100;
                        status = 'Met';
                    } else if (currentValue < goal.targetValue) {
                        progress = Math.min(100, (currentValue / goal.targetValue) * 100);
                    } else { // currentValue > targetValueUpper
                        progress = Math.min(100, (goal.targetValueUpper! / currentValue) * 100);
                    }
                    break;
            }
            return { name, currentValue, progress, status };
        }).sort((a,b) => a.name.localeCompare(b.name));

    }, [goal, data]);

    return (
        <Card>
            <div className="flex justify-between items-start">
                <div>
                    <h4 className="text-lg font-bold text-white">{goal.name}</h4>
                    <p className="text-sm text-gray-400 capitalize">{goal.aggregation} of {goal.metricColumn} {goal.groupByColumn ? `by ${goal.groupByColumn}` : ''}</p>
                </div>
                <div className="relative group">
                    <button onClick={onEdit} className="text-sm px-3 py-1 bg-zinc-700 hover:bg-zinc-600 rounded-md mr-2">Edit</button>
                    <button onClick={onDelete} className="text-sm px-3 py-1 bg-red-800/50 text-red-400 hover:bg-red-800 rounded-md">Delete</button>
                </div>
            </div>
            <div className="mt-4 space-y-3">
                {progressData.map(p => (
                    <div key={p.name}>
                        <div className="flex justify-between items-baseline mb-1 text-sm">
                            <span className="font-semibold text-gray-300">{p.name}</span>
                            <span className="font-mono text-gray-400">{p.currentValue.toFixed(2)} / {goal.goalType === 'in_range' ? `[${goal.targetValue}-${goal.targetValueUpper}]` : goal.targetValue}</span>
                        </div>
                        <ProgressBar progress={p.progress} label={`${p.progress.toFixed(0)}% Complete`} />
                        <div className={`text-xs font-semibold mt-1 text-right ${p.status === 'Met' ? 'text-green-400' : 'text-amber-400'}`}>{p.status}</div>
                    </div>
                ))}
            </div>
            {dateColumns.length > 0 && (
                <div className="mt-4 pt-4 border-t border-dark-border">
                    <button onClick={() => setIsExpanded(!isExpanded)} className="text-sm text-brand-purple hover:underline">
                        {isExpanded ? 'Hide Trend' : 'View Trend Over Time'}
                    </button>
                    {isExpanded && <GoalTimelineChart goal={goal} data={data} dateColumns={dateColumns} />}
                </div>
            )}
        </Card>
    );
};

const GoalTimelineChart: React.FC<{ goal: Goal, data: any[], dateColumns: string[] }> = ({ goal, data, dateColumns }) => {
    const [timeCol, setTimeCol] = useState(dateColumns[0]);
    const [granularity, setGranularity] = useState<'monthly' | 'yearly'>('monthly');
    const [isFullScreen, setIsFullScreen] = useState(false);

    const chartData = useMemo(() => {
        const groups = new Map<string, Map<string, number[]>>();
        data.forEach(row => {
            const date = new Date(row[timeCol]);
            if (isNaN(date.getTime())) return;
            const groupKey = goal.groupByColumn ? String(row[goal.groupByColumn] ?? 'N/A') : 'Overall';
            const metric = parseFloat(row[goal.metricColumn]);
            if (isNaN(metric)) return;

            let timeKey = (granularity === 'yearly') ? `${date.getFullYear()}` : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            
            if (!groups.has(groupKey)) groups.set(groupKey, new Map());
            const timeMap = groups.get(groupKey)!;
            if (!timeMap.has(timeKey)) timeMap.set(timeKey, []);
            timeMap.get(timeKey)!.push(metric);
        });

        const allTimeKeys = new Set<string>();
        groups.forEach(timeMap => timeMap.forEach((_, key) => allTimeKeys.add(key)));
        const sortedTimeKeys = Array.from(allTimeKeys).sort();
        
        const datasets = Array.from(groups.entries()).map(([groupName, timeMap], i) => {
            const dataPoints = sortedTimeKeys.map(timeKey => {
                const values = timeMap.get(timeKey);
                if (!values) return null;
                switch (goal.aggregation) {
                    case 'sum': return values.reduce((a, b) => a + b, 0);
                    case 'average': return values.reduce((a, b) => a + b, 0) / values.length;
                    case 'min': return Math.min(...values);
                    case 'max': return Math.max(...values);
                    case 'count': return values.length;
                }
            });
            return {
                label: groupName,
                data: dataPoints,
                borderColor: CHART_COLORS[i % CHART_COLORS.length],
                backgroundColor: `${CHART_COLORS[i % CHART_COLORS.length]}33`,
                fill: true,
                tension: 0.1,
            };
        });

        const targetLineData = {
            label: 'Target',
            data: sortedTimeKeys.map(() => goal.targetValue),
            borderColor: '#F87171',
            borderWidth: 2,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false,
        };
        datasets.push(targetLineData as any);

        if (goal.goalType === 'in_range' && goal.targetValueUpper) {
             const upperTargetLineData = {
                label: 'Upper Target',
                data: sortedTimeKeys.map(() => goal.targetValueUpper),
                borderColor: '#F87171',
                borderWidth: 2,
                borderDash: [5, 5],
                pointRadius: 0,
                fill: false,
            };
            datasets.push(upperTargetLineData as any);
        }

        return { labels: sortedTimeKeys, datasets };

    }, [goal, data, timeCol, granularity]);
    
    // FIX: Add a return statement to render the chart and its controls. This resolves a type error where the component was returning 'void'.
    const renderChart = () => {
        if (!chartData) return null;
        const options = {
            maintainAspectRatio: false, responsive: true,
            // FIX: Map granularity 'monthly' to Chart.js 'month' to resolve type error.
            scales: { x: { type: 'time' as const, time: { unit: granularity === 'monthly' ? 'month' : 'year' } }, y: { beginAtZero: false } },
            plugins: { legend: { display: !!goal.groupByColumn } }
        };
        return <Line options={options} data={chartData} />;
    };

    return (
        <div className="mt-4">
            <div className="flex items-center space-x-4 mb-4">
                <div className="flex-1"><ControlSelect label="Time Column" value={timeCol} onChange={setTimeCol} options={dateColumns} /></div>
                <div className="flex-1"><ControlSelect label="Granularity" value={granularity} onChange={setGranularity} options={['monthly', 'yearly']} /></div>
            </div>
            <div className="h-64 relative">
                <button onClick={() => setIsFullScreen(true)} className="absolute top-1 right-1 z-10 p-2 text-gray-400 hover:text-white transition-colors rounded-full hover:bg-zinc-700" title="Expand chart">
                    <ExpandIcon className="w-4 h-4" />
                </button>
                {renderChart()}
            </div>
            {isFullScreen && (
                <div className="fixed inset-0 bg-dark-bg/90 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsFullScreen(false)}>
                    <div className="w-full h-full bg-dark-card border border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="p-4 border-b border-dark-border flex justify-between items-center flex-shrink-0">
                            <h3 className="text-lg font-semibold text-white">Goal Trend: {goal.name}</h3>
                            <button onClick={() => setIsFullScreen(false)} className="p-2 text-gray-400 hover:text-white rounded-full hover:bg-zinc-700" title="Close full screen">
                                <XIcon className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="flex-grow p-6">
                            {renderChart()}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- Main Component ---

interface GoalTrackerProps {
    project: Project;
    dataset: Dataset | null;
    version: Version | null;
    onUpdateGoals: (goals: Goal[]) => void;
}

const GoalTracker: React.FC<GoalTrackerProps> = ({ project, dataset, version, onUpdateGoals }) => {
    // Data state
    const [loadedData, setLoadedData] = useState<LoadedVersionData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    // UI State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [goalToEdit, setGoalToEdit] = useState<Goal | null>(null);
    const [filter, setFilter] = useState<'all' | 'met' | 'not_met'>('all');

    const goals = useMemo(() => project.goals || [], [project.goals]);
    const goalsForCurrentDataset = useMemo(() => goals.filter(g => g.datasetId === dataset?.id), [goals, dataset]);
    
    // Load data for selected version
    useEffect(() => {
        const loadVersionData = async () => {
            if (!dataset || !version) { setLoadedData(null); return; }
            if (loadedData) return; // Data already loaded for this version

            setIsLoading(true); setError(null);
            try {
                const csvContent = await fs.readFile(version.path);
                const file = new File([csvContent], dataset.filename, { type: "text/csv" });
                const { profile, dataset: data } = await profileCsv(file);
                setLoadedData({ profile, data });
            } catch (err) { setError("Could not load or process dataset version."); }
            finally { setIsLoading(false); }
        };
        loadVersionData();
    }, [version, dataset, loadedData]);

    const { numericColumns, categoricalColumns, dateColumns } = useMemo(() => {
        if (!loadedData) return { numericColumns: [], categoricalColumns: [], dateColumns: [] };
        const numCols: string[] = [], catCols: string[] = [], dateCols: string[] = [];
        loadedData.profile.forEach(p => {
            if (p.type === 'numeric') numCols.push(p.name);
            if (p.type === 'categorical') catCols.push(p.name);
            if (p.type === 'date') dateCols.push(p.name);
        });
        return { numericColumns: numCols, categoricalColumns: catCols, dateColumns: dateCols };
    }, [loadedData]);

    const handleSaveGoal = (goal: Goal) => {
        const existingIndex = goals.findIndex(g => g.id === goal.id);
        let newGoals;
        if (existingIndex > -1) {
            newGoals = [...goals];
            newGoals[existingIndex] = goal;
        } else {
            newGoals = [...goals, goal];
        }
        onUpdateGoals(newGoals);
    };

    const handleDeleteGoal = (goalId: string) => {
        if (window.confirm("Are you sure you want to delete this goal?")) {
            onUpdateGoals(goals.filter(g => g.id !== goalId));
        }
    };
    
    const renderContent = () => {
        if (!dataset) {
            return ( <div className="flex items-center justify-center h-full text-center"><div>
                <GoalIcon className="w-16 h-16 text-brand-purple mx-auto mb-6" />
                <h3 className="text-xl font-semibold text-white">Select a Dataset</h3>
                <p className="text-gray-400 mt-2">Choose a dataset to track goals.</p>
            </div></div>);
        }
        if (isLoading) return <div className="flex items-center justify-center h-full"><SpinnerIcon className="w-10 h-10" /></div>;
        if (error) return <div className="flex items-center justify-center h-full text-red-400 p-8 bg-zinc-900 rounded-lg">{error}</div>;
        if (!loadedData) return null;
        
        return (
            <div className="space-y-6">
                {goalsForCurrentDataset.length > 0 ? (
                    goalsForCurrentDataset.map(goal => (
                         <GoalCard 
                            key={goal.id} 
                            goal={goal} 
                            data={loadedData.data} 
                            onDelete={() => handleDeleteGoal(goal.id)}
                            onEdit={() => { setGoalToEdit(goal); setIsModalOpen(true); }}
                            dateColumns={dateColumns}
                         />
                    ))
                ) : (
                    <Card><div className="text-center py-12">
                        <GoalIcon className="w-12 h-12 mx-auto text-gray-500 mb-4" />
                        <h3 className="text-lg font-semibold text-white">No Goals for this Dataset</h3>
                        <p className="text-gray-400 mt-1">Click "Create New Goal" to start tracking.</p>
                    </div></Card>
                )}
            </div>
        );
    };

    return (
        <div className="animate-fade-in">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-3xl font-bold text-white">Goal Tracker</h2>
                    <p className="text-gray-400">Define and monitor your project objectives.</p>
                </div>
                <button
                    onClick={() => { setGoalToEdit(null); setIsModalOpen(true); }}
                    disabled={!dataset}
                    className="px-4 py-2 bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-purple-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    + Create New Goal
                </button>
            </div>
            
            {renderContent()}

            <CreateGoalModal 
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSave={handleSaveGoal}
                numericColumns={numericColumns}
                categoricalColumns={categoricalColumns}
                existingGoal={goalToEdit}
                datasetId={dataset?.id || null}
            />
        </div>
    );
};


export default GoalTracker;
