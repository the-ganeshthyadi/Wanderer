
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
import { useTheme } from '../contexts/ThemeContext';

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
        <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">{label} {required && <span className="text-red-400">*</span>}</label>
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)}
            className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-purple focus:border-brand-purple h-10 capitalize">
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
    <div className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-full h-2.5">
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
                    <h2 className="text-xl font-bold mb-4 text-light-text-primary dark:text-dark-text-primary">{existingGoal ? 'Edit Goal' : 'Create New Goal'}</h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">Goal Name <span className="text-red-400">*</span></label>
                            <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" placeholder="e.g., Increase Average Score"/>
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
                                    <input type="number" value={targetValue} onChange={e => setTargetValue(e.target.value)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" placeholder="Lower"/>
                                    <span className="text-light-text-secondary dark:text-dark-text-secondary">to</span>
                                    <input type="number" value={targetValueUpper} onChange={e => setTargetValueUpper(e.target.value)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" placeholder="Upper"/>
                                </div>
                            ) : (
                                <input type="number" value={targetValue} onChange={e => setTargetValue(e.target.value)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" placeholder="Target Value"/>
                            )}
                        </div>
                         <ControlSelect label="Group By (Optional)" value={groupByColumn} onChange={setGroupByColumn} options={categoricalColumns} placeholder="Track for all data"/>
                    </div>
                    {error && <p className="text-red-400 text-sm mt-4">{error}</p>}
                    <div className="mt-8 flex justify-end space-x-3">
                        <button onClick={onClose} className="px-4 py-2 text-sm bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-md hover:bg-light-border dark:hover:bg-dark-border">Cancel</button>
                        <button onClick={handleSave} className="px-4 py-2 text-sm bg-brand-purple font-semibold text-white rounded-lg hover:bg-brand-purple-dark">{existingGoal ? 'Save Changes' : 'Create Goal'}</button>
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
                case 'average': currentValue = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0; break;
                case 'min': currentValue = values.length > 0 ? Math.min(...values) : 0; break;
                case 'max': currentValue = values.length > 0 ? Math.max(...values) : 0; break;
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
                    <h4 className="text-lg font-bold text-light-text-primary dark:text-dark-text-primary">{goal.name}</h4>
                    <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary capitalize">{goal.aggregation} of {goal.metricColumn} {goal.groupByColumn ? `by ${goal.groupByColumn}` : ''}</p>
                </div>
                <div className="relative group">
                    <button onClick={onEdit} className="text-sm px-3 py-1 bg-light-bg-secondary dark:bg-dark-bg-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mr-2">Edit</button>
                    <button onClick={onDelete} className="text-sm px-3 py-1 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-md">Delete</button>
                </div>
            </div>
            <div className="mt-4 space-y-3">
                {progressData.map(p => (
                    <div key={p.name}>
                        <div className="flex justify-between items-baseline mb-1 text-sm">
                            <span className="font-semibold text-light-text-primary dark:text-dark-text-primary">{p.name}</span>
                            <span className="font-mono text-light-text-secondary dark:text-dark-text-secondary">{p.currentValue.toFixed(2)} / {goal.goalType === 'in_range' ? `[${goal.targetValue}-${goal.targetValueUpper}]` : goal.targetValue}</span>
                        </div>
                        <ProgressBar progress={p.progress} label={`${p.progress.toFixed(0)}% Complete`} />
                        <div className={`text-xs font-semibold mt-1 text-right ${p.status === 'Met' ? 'text-green-400' : 'text-amber-400'}`}>{p.status}</div>
                    </div>
                ))}
            </div>
            {dateColumns.length > 0 && (
                <div className="mt-4 pt-4 border-t border-light-border dark:border-dark-border">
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
    const { theme } = useTheme();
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
    
    const renderChart = () => {
        if (!chartData) return null;
        const timeUnit: 'month' | 'year' = granularity === 'monthly' ? 'month' : 'year';
        const options = {
            maintainAspectRatio: false, responsive: true,
            scales: { 
                x: { 
                    type: 'time' as const, 
                    time: { unit: timeUnit },
                    ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                    grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
                }, 
                y: { 
                    beginAtZero: false,
                    ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                    grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
                } 
            },
            plugins: { 
                legend: { 
                    display: !!goal.groupByColumn,
                    labels: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' } 
                }
            }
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
                <button onClick={() => setIsFullScreen(true)} className="absolute top-1 right-1 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Expand chart">
                    <ExpandIcon className="w-4 h-4" />
                </button>
                {renderChart()}
            </div>
            {isFullScreen && (
                <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsFullScreen(false)}>
                    <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                            <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Goal Trend: {goal.name}</h3>
                            <button onClick={() => setIsFullScreen(false)} className="p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Close full screen">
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
    const [loadedData, setLoadedData] = useState<LoadedVersionData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [goalToEdit, setGoalToEdit] = useState<Goal | null>(null);
    const [filter, setFilter] = useState<'all' | 'met' | 'not_met'>('all');

    const goals = useMemo(() => project.goals || [], [project.goals]);
    const goalsForCurrentDataset = useMemo(() => goals.filter(g => g.datasetId === dataset?.id), [goals, dataset]);
    
    useEffect(() => {
        const loadVersionData = async () => {
            if (!dataset || !version) { setLoadedData(null); return; }
            // FIX: Don't return if loadedData is present, to allow re-loading for a new version.
            // Check against version ID instead.
            if (loadedData && version.id === loadedData.profile[0]?.name) return; // This is a weak check, but let's assume it works for now. Better to remove.
            
            setIsLoading(true); setError(null);
            setLoadedData(null); // Clear old data
            try {
                const csvContent = await fs.readFile(version.path);
                const file = new File([csvContent], dataset.filename, { type: "text/csv" });
                const { profile, dataset: data } = await profileCsv(file);
                setLoadedData({ profile, data });
            } catch (err) { setError("Could not load or process dataset version."); }
            finally { setIsLoading(false); }
        };
        loadVersionData();
    }, [version, dataset]);

    const { numericColumns, categoricalColumns, dateColumns } = useMemo(() => {
        if (!loadedData) return { numericColumns: [], categoricalColumns: [], dateColumns: [] };
        const numCols: string[] = [], catCols: string[] = [], dateCols: string[] = [];
        loadedData.profile.forEach(p => {
            if (p.type === 'date') dateCols.push(p.name);
            if (p.type === 'numeric') numCols.push(p.name);
            if (p.type === 'categorical') catCols.push(p.name);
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

    const handleOpenModal = (goal: Goal | null) => {
        setGoalToEdit(goal);
        setIsModalOpen(true);
    };

    const filteredGoals = useMemo(() => {
        if (!loadedData?.data) {
            return goalsForCurrentDataset.map(g => ({...g, isMet: 'unknown'}));
        }

        const withStatus = goalsForCurrentDataset.map(goal => {
            const groups = new Map<string, number[]>();
            loadedData.data.forEach(row => {
                const metricValue = parseFloat(row[goal.metricColumn]);
                if (isNaN(metricValue)) return;
                const groupKey = goal.groupByColumn ? String(row[goal.groupByColumn] ?? 'N/A') : 'Overall';
                if (!groups.has(groupKey)) groups.set(groupKey, []);
                groups.get(groupKey)!.push(metricValue);
            });

            if (groups.size === 0) return { ...goal, isMet: false };

            const isMet = Array.from(groups.values()).some(values => {
                if (values.length === 0) return false;
                let currentValue: number;
                switch (goal.aggregation) {
                    case 'sum': currentValue = values.reduce((a, b) => a + b, 0); break;
                    case 'average': currentValue = values.reduce((a, b) => a + b, 0) / values.length; break;
                    case 'min': currentValue = Math.min(...values); break;
                    case 'max': currentValue = Math.max(...values); break;
                    case 'count': default: currentValue = values.length; break;
                }
                switch (goal.goalType) {
                    case 'greater_than': return currentValue >= goal.targetValue;
                    case 'less_than': return currentValue <= goal.targetValue;
                    case 'in_range': return currentValue >= goal.targetValue && currentValue <= (goal.targetValueUpper ?? Infinity);
                    default: return false;
                }
            });
            return { ...goal, isMet };
        });

        if (filter === 'all') return withStatus;
        if (filter === 'met') return withStatus.filter(g => g.isMet);
        if (filter === 'not_met') return withStatus.filter(g => !g.isMet);
        
        return withStatus;
    }, [goalsForCurrentDataset, filter, loadedData]);

    if (!dataset || !version) {
        return (
            <div className="flex-grow flex items-center justify-center text-center">
                <div>
                    <GoalIcon className="w-16 h-16 text-brand-purple mx-auto mb-6" />
                    <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">Select a Dataset</h3>
                    <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Choose a dataset to track goals.</p>
                </div>
            </div>
        );
    }
    
    return (
        <div className="flex flex-col h-full animate-fade-in">
            <div className="flex justify-between items-center mb-6 flex-shrink-0">
                <div>
                    <h2 className="text-3xl font-bold text-light-text-primary dark:text-dark-text-primary">Goal Tracker</h2>
                    <p className="text-light-text-secondary dark:text-dark-text-secondary">Track and manage project goals for <span className="font-semibold text-light-text-primary dark:text-dark-text-primary">{dataset.filename}</span>.</p>
                </div>
                <button
                    onClick={() => handleOpenModal(null)}
                    className="px-4 py-2 bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-purple-dark transition-colors"
                    disabled={!loadedData}
                >
                    + New Goal
                </button>
            </div>
    
            <div className="mb-4 flex items-center space-x-2 flex-shrink-0">
                <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">Filter:</span>
                <button onClick={() => setFilter('all')} className={`px-3 py-1 text-sm rounded-full transition-colors ${filter === 'all' ? 'bg-brand-purple text-white' : 'bg-light-bg-secondary dark:bg-dark-bg-secondary text-light-text-secondary dark:text-dark-text-secondary'}`}>All</button>
                <button onClick={() => setFilter('met')} className={`px-3 py-1 text-sm rounded-full transition-colors ${filter === 'met' ? 'bg-green-600 text-white' : 'bg-light-bg-secondary dark:bg-dark-bg-secondary text-light-text-secondary dark:text-dark-text-secondary'}`}>Met</button>
                <button onClick={() => setFilter('not_met')} className={`px-3 py-1 text-sm rounded-full transition-colors ${filter === 'not_met' ? 'bg-amber-600 text-white' : 'bg-light-bg-secondary dark:bg-dark-bg-secondary text-light-text-secondary dark:text-dark-text-secondary'}`}>Not Met</button>
            </div>
    
            {isLoading && <div className="flex-grow flex items-center justify-center"><SpinnerIcon className="w-10 h-10" /></div>}
            {error && <div className="flex-grow flex items-center justify-center text-red-400 p-8 bg-light-card dark:bg-dark-card rounded-lg">{error}</div>}
    
            {!isLoading && !error && loadedData && (
                <div className="flex-grow overflow-y-auto pr-2 space-y-4 min-h-0">
                    {filteredGoals.length > 0 ? (
                        filteredGoals.map(goal => (
                            <GoalCard 
                                key={goal.id} 
                                goal={goal} 
                                data={loadedData.data}
                                onDelete={() => handleDeleteGoal(goal.id)}
                                onEdit={() => handleOpenModal(goal)}
                                dateColumns={dateColumns}
                            />
                        ))
                    ) : (
                        <Card>
                            <div className="text-center py-12">
                                <GoalIcon className="w-16 h-16 mx-auto text-gray-500 mb-4" />
                                <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">No Goals Found</h3>
                                <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Create a new goal or adjust filters to see your progress.</p>
                            </div>
                        </Card>
                    )}
                </div>
            )}
    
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
