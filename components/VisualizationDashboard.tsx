import React, { useState, useEffect, useMemo } from 'react';
import { Project, Dataset, Version, ColumnProfile, JournalEntry, VisualConfig } from '../types';
import { fs } from '../lib/file-system';
import { profileCsv } from '../lib/api';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { DashboardIcon } from './icons/DashboardIcon';
import { Bar, Line, Scatter, Pie } from 'react-chartjs-2';
import ToggleSwitch from './ToggleSwitch';
import { XIcon } from './icons/XIcon';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  TimeScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { PinIcon } from './icons/PinIcon';
import PinToJournalModal from './PinToJournalModal';
import { ExpandIcon } from './icons/ExpandIcon';
import { useTheme } from '../contexts/ThemeContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  TimeScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

interface LoadedVersionData {
    profile: ColumnProfile[];
    data: Record<string, any>[];
    headers: string[];
    rowCount: number;
}

type Aggregation = 'none' | 'count' | 'sum' | 'average' | 'min' | 'max';
type FilterOperator = 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'gt' | 'lt' | 'gte' | 'lte';
interface Filter {
    id: number;
    column: string | null;
    operator: FilterOperator | null;
    value: string;
}

const CHART_TYPES = [
    'Bar Chart', 'Line Chart', 'Scatter Plot', 'Pie Chart', 'Area Chart', 'Histogram',
    'Box Plot', 'Heatmap', 'Treemap'
];
const COMING_SOON_CHARTS = ['Box Plot', 'Heatmap', 'Treemap'];

interface VisualizationDashboardProps {
    project: Project;
    dataset: Dataset | null;
    version: Version | null;
    onUpdateEntries: (entries: JournalEntry[]) => void;
}

const VisualizationDashboard: React.FC<VisualizationDashboardProps> = ({ project, dataset, version, onUpdateEntries }) => {
    const { theme } = useTheme();
    const [loadedVersionData, setLoadedVersionData] = useState<LoadedVersionData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Control State
    const [activeSubTab, setActiveSubTab] = useState<'builder' | 'filters'>('builder');
    const [isAggregatedView, setIsAggregatedView] = useState(true);
    const [xAxis, setXAxis] = useState<string | null>(null);
    const [yAxis, setYAxis] = useState<string | null>(null);
    const [aggregation, setAggregation] = useState<Aggregation>('none');
    const [groupBy, setGroupBy] = useState<string | null>(null);
    const [chartType, setChartType] = useState<string>(CHART_TYPES[0]);
    const [filters, setFilters] = useState<Filter[]>([]);
    const [processedChartData, setProcessedChartData] = useState<any>(null);
    const [isFullScreen, setIsFullScreen] = useState(false);

    // Pinning State
    const [isPinModalOpen, setIsPinModalOpen] = useState(false);
    const [visualToPin, setVisualToPin] = useState<VisualConfig | null>(null);

    // Reset state when dataset changes
    useEffect(() => {
        setLoadedVersionData(null);
        setXAxis(null);
        setYAxis(null);
        setAggregation('none');
        setGroupBy(null);
        setFilters([]);
        setProcessedChartData(null);
        setError(null);
    }, [dataset, version]);

    // Load data for selected version
    useEffect(() => {
        const loadVersionData = async () => {
            if (!dataset || !version || !version.path) {
                setLoadedVersionData(null); return;
            }
            if (loadedVersionData) return; // Data already loaded for this version

            setIsLoading(true);
            setError(null);
            try {
                const csvContent = await fs.readFile(version.path);
                const file = new File([csvContent], dataset.filename, { type: "text/csv" });
                const { profile, dataset: data, headers, rowCount } = await profileCsv(file);
                setLoadedVersionData({ profile, data, headers, rowCount });
            } catch (err) {
                console.error("Failed to load version data:", err);
                setError("Could not load or process dataset version.");
            } finally {
                setIsLoading(false);
            }
        };
        loadVersionData();
    }, [version, dataset, loadedVersionData]);
    
    const profileMap = useMemo(() => {
        if (!loadedVersionData) return new Map();
        return new Map(loadedVersionData.profile.map(p => [p.name, p]));
    }, [loadedVersionData]);

    const numericColumns = useMemo(() => loadedVersionData?.profile.filter(p => p.type === 'numeric').map(p => p.name) || [], [loadedVersionData]);
    const categoricalColumns = useMemo(() => loadedVersionData?.profile.filter(p => ['categorical', 'date'].includes(p.type)).map(p => p.name) || [], [loadedVersionData]);
    
    // Auto-suggest chart type
    useEffect(() => {
        if (!isAggregatedView) {
            if (xAxis && yAxis) setChartType('Scatter Plot');
            else if (xAxis) setChartType('Line Chart'); // Or something else suitable for raw data
            return;
        }
        if (!xAxis) return;
        const xProf = profileMap.get(xAxis);
        const yProf = yAxis ? profileMap.get(yAxis) : null;
        if (xProf && !yProf) {
            if (xProf.type === 'numeric') setChartType('Histogram');
            else setChartType('Bar Chart');
        } else if (xProf && yProf) {
            if (['date', 'categorical'].includes(xProf.type) && yProf.type === 'numeric') setChartType('Bar Chart');
            else if (xProf.type === 'numeric' && yProf.type === 'numeric') setChartType('Scatter Plot');
        }
    }, [xAxis, yAxis, isAggregatedView, profileMap]);

    // Process data for charting
    useEffect(() => {
        if (!loadedVersionData) { setProcessedChartData(null); return; }
        setError(null);

        try {
            // 1. Apply Filters
            const filteredData = filters.reduce((data, filter) => {
                if (!filter.column || !filter.operator) return data;
                return data.filter(row => {
                    const rowValue = row[filter.column!];
                    const filterValue = filter.value;
                    const rowValueLower = String(rowValue).toLowerCase();
                    const filterValueLower = String(filterValue).toLowerCase();
                    
                    switch (filter.operator) {
                        case 'equals': return rowValueLower == filterValueLower;
                        case 'not_equals': return rowValueLower != filterValueLower;
                        case 'contains': return rowValueLower.includes(filterValueLower);
                        case 'not_contains': return !rowValueLower.includes(filterValueLower);
                        case 'gt': return Number(rowValue) > Number(filterValue);
                        case 'lt': return Number(rowValue) < Number(filterValue);
                        case 'gte': return Number(rowValue) >= Number(filterValue);
                        case 'lte': return Number(rowValue) <= Number(filterValue);
                        default: return true;
                    }
                });
            }, [...loadedVersionData.data]);

            let labels: (string | number)[] = [];
            let dataPoints: any[] = [];
            let chartLabel = yAxis || xAxis || '';

            // 2. Process based on View (Aggregated vs Raw)
            if (isAggregatedView) {
                const agg = aggregation === 'none' && yAxis ? 'sum' : aggregation;
                const groupCol = groupBy || xAxis;
                if (!groupCol || agg === 'none') { setProcessedChartData(null); return; }

                const groups = new Map<any, any[]>();
                filteredData.forEach(row => {
                    const groupKey = row[groupCol];
                    if (!groups.has(groupKey)) groups.set(groupKey, []);
                    groups.get(groupKey)!.push(yAxis ? row[yAxis] : 1);
                });
                
                const aggregatedData: { key: any; value: number }[] = [];
                for (const [key, values] of groups.entries()) {
                    let value: number | null = null;
                    const numericValues = values.map(Number).filter(v => isFinite(v));
                    if (agg === 'count') { value = values.length; }
                    else if (numericValues.length > 0) {
                        switch (agg) {
                            case 'sum': value = numericValues.reduce((a, b) => a + b, 0); break;
                            case 'average': value = numericValues.reduce((a, b) => a + b, 0) / numericValues.length; break;
                            case 'min': value = Math.min(...numericValues); break;
                            case 'max': value = Math.max(...numericValues); break;
                        }
                    }
                    if (value !== null) aggregatedData.push({ key, value });
                }
                aggregatedData.sort((a, b) => String(a.key).localeCompare(String(b.key)));
                labels = aggregatedData.map(d => d.key);
                dataPoints = aggregatedData.map(d => d.value);
                chartLabel = `${yAxis || 'Records'} (${agg})`;
            } else { // Raw Data View
                if (!xAxis) { setProcessedChartData(null); return; }
                labels = filteredData.map(row => row[xAxis]);
                dataPoints = yAxis ? filteredData.map(row => row[yAxis]) : [];
                chartLabel = yAxis || xAxis;
                if (chartType === 'Scatter Plot' && xAxis && yAxis) {
                    dataPoints = filteredData.map(row => ({ x: row[xAxis], y: row[yAxis] }));
                }
            }
            
            setProcessedChartData({
                labels,
                datasets: [{
                    label: chartLabel, data: dataPoints,
                    backgroundColor: chartType === 'Pie Chart' ? ['#8B5CF6', '#A78BFA', '#4F46E5', '#EC4899', '#22D3EE', '#FBBF24', '#34D399'] : 'rgba(139, 92, 246, 0.6)',
                    borderColor: '#8B5CF6', borderWidth: 1, fill: chartType === 'Area Chart',
                }]
            });
        } catch (e: any) {
            console.error("Chart data processing error:", e);
            setError(e.message || "Failed to process data for the chart.");
            setProcessedChartData(null);
        }
    }, [loadedVersionData, xAxis, yAxis, aggregation, chartType, profileMap, groupBy, filters, isAggregatedView]);

    const addFilter = () => setFilters([...filters, { id: Date.now(), column: null, operator: 'equals', value: '' }]);
    const removeFilter = (id: number) => setFilters(filters.filter(f => f.id !== id));
    const updateFilter = (id: number, newFilter: Partial<Filter>) => {
        setFilters(filters.map(f => f.id === id ? { ...f, ...newFilter } : f));
    };

    const handleOpenPinModal = () => {
        if (!processedChartData || (!xAxis && !yAxis) || !dataset || !version) return;

        const config: VisualConfig = {
            id: `vis-${Date.now()}`,
            type: 'visualizer_chart',
            sourceTab: 'visualizer',
            title: `${chartType} of ${yAxis || 'Count'} by ${xAxis || 'Category'}`,
            datasetId: dataset.id,
            versionId: version.id,
            config: {
                isAggregatedView, xAxis, yAxis, aggregation, groupBy, chartType, filters,
                processedChartData
            }
        };
        setVisualToPin(config);
        setIsPinModalOpen(true);
    };

    const handlePinToJournal = (entryId: string | 'new', newTitle?: string) => {
        if (!visualToPin) return;
        let updatedEntries = [...(project.journalEntries || [])];
        if (entryId === 'new') {
            const newEntry: JournalEntry = {
                id: `entry-${Date.now()}`,
                title: newTitle!,
                content: `Pinned a visualization: ${visualToPin.title}`,
                tags: ['visualization'],
                createdAt: new Date().toISOString(),
                pinnedVisuals: [visualToPin]
            };
            updatedEntries.push(newEntry);
        } else {
            updatedEntries = updatedEntries.map(entry => 
                entry.id === entryId ? { ...entry, pinnedVisuals: [...(entry.pinnedVisuals || []), visualToPin] } : entry
            );
        }
        onUpdateEntries(updatedEntries);
        setIsPinModalOpen(false);
        setVisualToPin(null);
    };

    const renderChart = () => {
        if (error) return <div className="text-red-400 text-center p-4">{error}</div>;
        if (!processedChartData) return <div className="text-light-text-secondary dark:text-dark-text-secondary text-center p-4">Configure your chart to see a preview.</div>;
        if (COMING_SOON_CHARTS.includes(chartType)) return <div className="text-light-text-secondary dark:text-dark-text-secondary text-center p-4">{chartType} is coming soon!</div>;

        const options = { 
            maintainAspectRatio: false, 
            responsive: true, 
            plugins: { 
                legend: { 
                    display: chartType === 'Pie Chart',
                    labels: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' } 
                } 
            },
            scales: {
                x: {
                    ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                    grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
                },
                y: {
                    ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                    grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
                },
            }
        };
        switch (chartType) {
            case 'Line Chart': case 'Area Chart': return <Line data={processedChartData} options={options} />;
            case 'Scatter Plot': return <Scatter data={processedChartData} options={options} />;
            case 'Pie Chart': return <Pie data={processedChartData} options={options} />;
            case 'Histogram': case 'Bar Chart': default: return <Bar data={processedChartData} options={options} />;
        }
    };
    
    const renderContent = () => {
        if (!dataset || !version) {
             return <div className="flex-grow flex items-center justify-center text-center"> <div>
                        <DashboardIcon className="w-16 h-16 text-brand-purple mx-auto mb-6" />
                        <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">Select a Dataset</h3>
                        <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Choose a dataset from the left to start building visualizations.</p>
                    </div> </div>;
        }
        if (isLoading) return <div className="flex-grow flex items-center justify-center"><SpinnerIcon className="w-10 h-10" /></div>;
        if (!loadedVersionData && error) return <div className="flex-grow flex items-center justify-center text-red-400">{error}</div>;
        if (!loadedVersionData) return <div className="flex-grow flex items-center justify-center text-light-text-secondary dark:text-dark-text-secondary">No data loaded for this version.</div>
        
        return (
            <div className="flex-grow flex flex-col min-h-0">
                <div className="px-4 py-2 border-b border-light-border dark:border-dark-border flex-shrink-0 flex justify-between items-center">
                    <div className="flex items-center space-x-1 bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-lg p-1">
                        <SubTabButton label="Chart Builder" isActive={activeSubTab === 'builder'} onClick={() => setActiveSubTab('builder')} />
                        <SubTabButton label="Filters & Grouping" isActive={activeSubTab === 'filters'} onClick={() => setActiveSubTab('filters')} />
                    </div>
                    <div className="flex items-center space-x-2">
                        <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">View Mode:</span>
                        <ToggleSwitch checked={isAggregatedView} onChange={setIsAggregatedView} />
                        <span className={`text-sm font-semibold ${isAggregatedView ? 'text-brand-purple' : 'text-light-text-secondary dark:text-dark-text-secondary'}`}>
                            {isAggregatedView ? 'Aggregated' : 'Raw Data'}
                        </span>
                    </div>
                </div>

                {activeSubTab === 'builder' && (
                    <div className="p-4 border-b border-light-border dark:border-dark-border flex-shrink-0">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <ControlSelect label="X-Axis" value={xAxis} onChange={setXAxis} options={loadedVersionData.headers} />
                            <ControlSelect label="Y-Axis" value={yAxis} onChange={setYAxis} options={loadedVersionData.headers} placeholder="Optional" />
                            <ControlSelect label="Aggregation" value={aggregation} onChange={setAggregation} options={['none', 'count', 'sum', 'average', 'min', 'max']} disabled={!isAggregatedView}/>
                            <ControlSelect label="Chart Type" value={chartType} onChange={setChartType} options={CHART_TYPES} optionDisabler={COMING_SOON_CHARTS} />
                        </div>
                    </div>
                )}

                {activeSubTab === 'filters' && (
                    <div className="p-4 border-b border-light-border dark:border-dark-border flex-shrink-0 space-y-4">
                         <div className="grid grid-cols-2 gap-4">
                            <ControlSelect label="Group By" value={groupBy} onChange={setGroupBy} options={categoricalColumns} placeholder="Optional" disabled={!isAggregatedView}/>
                        </div>
                        <div className="space-y-2">
                            {filters.map(filter => (
                                <div key={filter.id} className="grid grid-cols-12 gap-2 items-center animate-fade-in">
                                    <div className="col-span-4"><ControlSelect value={filter.column} onChange={val => updateFilter(filter.id, { column: val, value: '' })} options={loadedVersionData.headers} hideLabel /></div>
                                    <div className="col-span-3"><ControlSelect value={filter.operator} onChange={op => updateFilter(filter.id, { operator: op })} options={['equals', 'not_equals', 'contains', 'not_contains', 'gt', 'lt', 'gte', 'lte']} hideLabel/></div>
                                    <input type="text" value={filter.value} onChange={e => updateFilter(filter.id, { value: e.target.value })} placeholder="Value..." className="col-span-4 bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary h-10"/>
                                    <button onClick={() => removeFilter(filter.id)} className="col-span-1 flex items-center justify-center text-light-text-secondary dark:text-dark-text-secondary hover:text-red-500"><XIcon className="w-5 h-5"/></button>
                                </div>
                            ))}
                        </div>
                        <button onClick={addFilter} className="px-3 py-1.5 text-sm bg-light-bg-secondary dark:bg-dark-bg-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md text-light-text-primary dark:text-dark-text-primary">+ Add Filter</button>
                    </div>
                )}
                
                <div className="flex-grow p-4 relative min-h-0">
                    <button 
                        onClick={handleOpenPinModal}
                        className="absolute top-5 right-5 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-border dark:hover:bg-dark-border disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Pin to Journal"
                        disabled={!processedChartData || (!xAxis && !yAxis)}
                    >
                        <PinIcon className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => setIsFullScreen(true)}
                        className="absolute top-5 right-14 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-border dark:hover:bg-dark-border disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Expand chart"
                        disabled={!processedChartData}
                    >
                        <ExpandIcon className="w-5 h-5" />
                    </button>
                    {renderChart()}
                </div>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full">
            <div className="flex-grow flex flex-col bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg overflow-hidden">
                {renderContent()}
            </div>
            {isFullScreen && (
                <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsFullScreen(false)}>
                    <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                            <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Chart View: {chartType}</h3>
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
            <PinToJournalModal
                isOpen={isPinModalOpen}
                onClose={() => setIsPinModalOpen(false)}
                onPin={handlePinToJournal}
                journalEntries={project.journalEntries || []}
            />
        </div>
    );
};

const ControlSelect: React.FC<{
    label?: string; value: any; onChange: (val: any) => void;
    options: string[]; placeholder?: string; disabled?: boolean; optionDisabler?: string[]; hideLabel?: boolean;
}> = ({ label, value, onChange, options, placeholder, disabled, optionDisabler = [], hideLabel = false }) => (
    <div>
        {!hideLabel && <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">{label}</label>}
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)} disabled={disabled}
            className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-blue dark:focus:ring-brand-purple focus:border-brand-blue dark:focus:border-brand-purple disabled:opacity-50 disabled:cursor-not-allowed h-10">
            <option value="">{placeholder || 'Select...'}</option>
            {options.map(opt => (
                <option key={opt} value={opt} disabled={optionDisabler.includes(opt)} className="disabled:text-gray-600">
                    {opt.replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}{optionDisabler.includes(opt) ? ' (coming soon)' : ''}
                </option>
            ))}
        </select>
    </div>
);

const SubTabButton: React.FC<{ label: string; isActive: boolean; onClick: () => void; }> = ({ label, isActive, onClick }) => (
    <button onClick={onClick} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${
        isActive ? 'bg-brand-purple text-white' : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-border dark:hover:bg-dark-border'
    }`}>
        {label}
    </button>
);

export default VisualizationDashboard;
