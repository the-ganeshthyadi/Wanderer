import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Project, Dataset, Version, ColumnProfile, JournalEntry, VisualConfig } from '../types';
import Card from './Card';
import { fs } from '../lib/file-system';
import { profileCsv } from '../lib/api';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { TimeSeriesIcon } from './icons/TimeSeriesIcon';
import { Bar, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, TimeScale, PointElement,
  LineElement, BarElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import 'chartjs-adapter-date-fns';
import { PinIcon } from './icons/PinIcon';
import PinToJournalModal from './PinToJournalModal';
import { ExpandIcon } from './icons/ExpandIcon';
import { XIcon } from './icons/XIcon';
import { useTheme } from '../contexts/ThemeContext';

ChartJS.register(
  CategoryScale, LinearScale, TimeScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, Filler
);

const CHART_COLORS = ['#8B5CF6', '#EC4899', '#22D3EE', '#FBBF24', '#34D399', '#A78BFA'];

interface LoadedVersionData {
    profile: ColumnProfile[];
    data: Record<string, any>[];
    headers: string[];
    rowCount: number;
}

const getStartOfWeek = (d: Date) => {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day;
    return new Date(date.setDate(diff));
};

const getChartJsTimeUnit = (granularity: 'daily' | 'weekly' | 'monthly' | 'yearly'): 'day' | 'week' | 'month' | 'year' => {
    switch (granularity) {
        case 'daily': return 'day';
        case 'weekly': return 'week';
        case 'monthly': return 'month';
        case 'yearly': return 'year';
    }
};

interface TimeSeriesTrackerProps {
    project: Project;
    dataset: Dataset | null;
    version: Version | null;
    onUpdateEntries: (entries: JournalEntry[]) => void;
}

const TimeSeriesTracker: React.FC<TimeSeriesTrackerProps> = ({ project, dataset, version, onUpdateEntries }) => {
    const { theme } = useTheme();
    const [loadedData, setLoadedData] = useState<LoadedVersionData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [timeColumn, setTimeColumn] = useState<string | null>(null);
    const [metricColumn, setMetricColumn] = useState<string | null>(null);
    const [aggregation, setAggregation] = useState<'sum' | 'average' | 'count' | 'min' | 'max'>('sum');
    const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
    const [groupByColumn, setGroupByColumn] = useState<string | null>(null);
    const [chartType, setChartType] = useState<'Line' | 'Bar' | 'Area'>('Line');
    const [processedChartData, setProcessedChartData] = useState<any>(null);
    const [isFullScreen, setIsFullScreen] = useState(false);

    const [isPinModalOpen, setIsPinModalOpen] = useState(false);
    const [visualToPin, setVisualToPin] = useState<VisualConfig | null>(null);

    const resetControls = () => {
        setTimeColumn(null);
        setMetricColumn(null);
        setGroupByColumn(null);
        setAggregation('sum');
        setGranularity('monthly');
        setChartType('Line');
        setProcessedChartData(null);
    };

    useEffect(() => {
        const loadVersionData = async () => {
            if (!dataset || !version) {
                setLoadedData(null); 
                resetControls();
                return;
            }
            if(loadedData && version.id === loadedData.profile[0]?.name) return;

            setIsLoading(true);
            setError(null);
            resetControls();
            try {
                const csvContent = await fs.readFile(version.path);
                const file = new File([csvContent], dataset.filename, { type: "text/csv" });
                const { profile, dataset: data, headers, rowCount } = await profileCsv(file);
                setLoadedData({ profile, data, headers, rowCount });
            } catch (err: any) {
                setError("Could not load or process dataset version.");
            } finally {
                setIsLoading(false);
            }
        };
        loadVersionData();
    }, [dataset, version]);
    
    const { dateColumns, numericColumns, categoricalColumns } = useMemo(() => {
        if (!loadedData) return { dateColumns: [], numericColumns: [], categoricalColumns: [] };
        const dateCols: string[] = [];
        const numCols: string[] = [];
        const catCols: string[] = [];
        loadedData.profile.forEach(p => {
            if (p.type === 'date') dateCols.push(p.name);
            if (p.type === 'numeric') numCols.push(p.name);
            if (p.type === 'categorical') catCols.push(p.name);
        });
        return { dateColumns: dateCols, numericColumns: numCols, categoricalColumns: catCols };
    }, [loadedData]);

    useEffect(() => {
        if (loadedData) {
            setTimeColumn(dateColumns[0] || null);
            setMetricColumn(numericColumns[0] || null);
        }
    }, [dateColumns, numericColumns, loadedData]);
    
    useEffect(() => {
        if (!loadedData || !timeColumn || !metricColumn) {
            setProcessedChartData(null);
            return;
        }

        try {
            const groups = new Map<string, Map<string, number[]>>();
            
            for (const row of loadedData.data) {
                const timeValue = new Date(row[timeColumn]);
                if (isNaN(timeValue.getTime())) continue;

                const metricValue = parseFloat(row[metricColumn]);
                if (isNaN(metricValue)) continue;

                const groupName = groupByColumn ? String(row[groupByColumn] ?? 'N/A') : 'All Data';

                let timeKey = '';
                switch (granularity) {
                    case 'daily': timeKey = timeValue.toISOString().split('T')[0]; break;
                    case 'weekly': timeKey = getStartOfWeek(timeValue).toISOString().split('T')[0]; break;
                    case 'monthly': timeKey = `${timeValue.getFullYear()}-${String(timeValue.getMonth() + 1).padStart(2, '0')}`; break;
                    case 'yearly': timeKey = `${timeValue.getFullYear()}`; break;
                }

                if (!groups.has(timeKey)) groups.set(timeKey, new Map());
                const timeGroup = groups.get(timeKey)!;

                if (!timeGroup.has(groupName)) timeGroup.set(groupName, []);
                timeGroup.get(groupName)!.push(metricValue);
            }

            const sortedTimeKeys = Array.from(groups.keys()).sort();
            const allGroupNames = new Set<string>();
            sortedTimeKeys.forEach(key => {
                groups.get(key)!.forEach((_, groupName) => allGroupNames.add(groupName));
            });
            const sortedGroupNames = Array.from(allGroupNames).sort();

            const datasets = sortedGroupNames.map((groupName, i) => {
                const dataPoints: (number | null)[] = [];
                for (const timeKey of sortedTimeKeys) {
                    const values = groups.get(timeKey)?.get(groupName);
                    if (!values || values.length === 0) {
                        dataPoints.push(null);
                        continue;
                    }
                    let result: number;
                    switch (aggregation) {
                        case 'count': result = values.length; break;
                        case 'sum': result = values.reduce((a, b) => a + b, 0); break;
                        case 'average': result = values.reduce((a, b) => a + b, 0) / values.length; break;
                        case 'min': result = Math.min(...values); break;
                        case 'max': result = Math.max(...values); break;
                    }
                    dataPoints.push(result);
                }
                return {
                    label: groupName,
                    data: dataPoints,
                    borderColor: CHART_COLORS[i % CHART_COLORS.length],
                    backgroundColor: `${CHART_COLORS[i % CHART_COLORS.length]}33`, // with alpha
                    fill: chartType === 'Area',
                    tension: 0.1,
                };
            });

            setProcessedChartData({ labels: sortedTimeKeys, datasets });
        } catch (e: any) {
            setError('Failed to process data for the chart.');
        }
    }, [loadedData, timeColumn, metricColumn, aggregation, granularity, groupByColumn, chartType]);

    const handleOpenPinModal = () => {
        if (!processedChartData || !timeColumn || !metricColumn || !dataset || !version) return;
        const config: VisualConfig = {
            id: `vis-${Date.now()}`,
            type: 'timeseries_chart',
            sourceTab: 'time-series',
            title: `Time Series of ${metricColumn} by ${timeColumn}`,
            datasetId: dataset.id,
            versionId: version.id,
            config: {
                timeColumn, metricColumn, aggregation, granularity, groupByColumn, chartType,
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
                tags: ['visualization', 'time-series'],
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
        if (!processedChartData) {
            return (
                <div className="flex items-center justify-center h-full text-center text-light-text-secondary dark:text-dark-text-secondary">
                    <div>
                        <TimeSeriesIcon className="w-12 h-12 mx-auto mb-4" />
                        <p>Configure the controls above to render a chart.</p>
                    </div>
                </div>
            );
        }

        const ChartComponent = chartType === 'Line' || chartType === 'Area' ? Line : Bar;
        const options = {
            maintainAspectRatio: false, responsive: true,
            scales: { 
                x: { 
                    type: 'time' as const, 
                    time: { unit: getChartJsTimeUnit(granularity) },
                    ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                    grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
                }, 
                y: { 
                    beginAtZero: true,
                    ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                    grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
                } 
            },
            plugins: { 
                legend: { 
                    display: !!groupByColumn,
                    labels: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' } 
                } 
            }
        };

        return <ChartComponent options={options} data={processedChartData} />;
    };

    const renderRightPane = () => {
        if (!dataset) {
            return <div className="flex-grow flex items-center justify-center text-center"> <div>
                <TimeSeriesIcon className="w-16 h-16 text-brand-purple mx-auto mb-6" />
                <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">Select a Dataset</h3>
                <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Choose a dataset to begin your time-series analysis.</p>
            </div> </div>;
        }
        if (isLoading) {
            return <div className="flex items-center justify-center h-full"><SpinnerIcon className="w-10 h-10" /></div>
        }
        if (error) {
            return <div className="flex items-center justify-center h-full text-red-400 p-8 bg-light-card-secondary dark:bg-dark-card-secondary rounded-lg">{error}</div>
        }
        if (!loadedData) return null;

        return (
            <div className="animate-fade-in space-y-6">
                <Card>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <ControlSelect label="Time Axis" value={timeColumn} onChange={setTimeColumn} options={dateColumns} placeholder="Select Date Column" />
                        <ControlSelect label="Metric" value={metricColumn} onChange={setMetricColumn} options={numericColumns} placeholder="Select Metric" />
                        <ControlSelect label="Aggregation" value={aggregation} onChange={setAggregation} options={['sum', 'average', 'count', 'min', 'max']} />
                        <ControlSelect label="Granularity" value={granularity} onChange={setGranularity} options={['daily', 'weekly', 'monthly', 'yearly']} />
                        <ControlSelect label="Group By" value={groupByColumn} onChange={setGroupByColumn} options={categoricalColumns} placeholder="Optional" />
                        <div>
                             <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">Chart Type</label>
                             <div className="flex items-center space-x-1 bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-lg p-1">
                                <ChartTypeButton label="Line" active={chartType === 'Line'} onClick={() => setChartType('Line')} />
                                <ChartTypeButton label="Bar" active={chartType === 'Bar'} onClick={() => setChartType('Bar')} />
                                <ChartTypeButton label="Area" active={chartType === 'Area'} onClick={() => setChartType('Area')} />
                             </div>
                        </div>
                    </div>
                </Card>
                <Card className="h-[450px] p-6 relative">
                    <button 
                        onClick={handleOpenPinModal}
                        className="absolute top-5 right-5 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Pin to Journal"
                        disabled={!processedChartData}
                    >
                        <PinIcon className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => setIsFullScreen(true)}
                        className="absolute top-5 right-14 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Expand chart"
                        disabled={!processedChartData}
                    >
                        <ExpandIcon className="w-5 h-5" />
                    </button>
                    {renderChart()}
                </Card>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full">
            <main className="flex-1 pr-2">
                {renderRightPane()}
                {isFullScreen && (
                    <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsFullScreen(false)}>
                        <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                            <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                                <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Chart View: {chartType} Trend</h3>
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
            </main>
        </div>
    );
};

const ControlSelect: React.FC<{
    label: string; value: any; onChange: (val: any) => void;
    options: string[]; placeholder?: string;
}> = ({ label, value, onChange, options, placeholder }) => (
    <div>
        <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">{label}</label>
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)}
            className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-purple focus:border-brand-purple h-10">
            <option value="">{placeholder || 'Select...'}</option>
            {options.map(opt => ( <option key={opt} value={opt} className="capitalize">{opt}</option> ))}
        </select>
    </div>
);

const ChartTypeButton: React.FC<{ label: string; active: boolean; onClick: () => void; }> = ({ label, active, onClick }) => (
    <button onClick={onClick} className={`flex-1 px-3 py-1 text-sm font-semibold rounded-md transition-colors ${
        active ? 'bg-brand-purple text-white' : 'bg-light-bg dark:bg-dark-bg text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-border dark:hover:bg-dark-border'
    }`}>
        {label}
    </button>
);


export default TimeSeriesTracker;
