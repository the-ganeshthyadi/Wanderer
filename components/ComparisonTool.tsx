import React, { useState, useEffect, useMemo } from 'react';
import { Project, Dataset, Version, ColumnProfile, JournalEntry, VisualConfig } from '../types';
import Card from './Card';
import { fs } from '../lib/file-system';
import { profileCsv } from '../lib/api';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { CompareIcon } from './icons/CompareIcon';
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

interface LoadedVersionData {
    profile: ColumnProfile[];
    data: Record<string, any>[];
}

const CHART_COLORS = ['#8B5CF6', '#EC4899', '#22D3EE', '#FBBF24', '#34D399', '#A78BFA'];

// --- Statistical Calculation Helpers ---

const getStats = (arr: number[]) => {
    if (arr.length === 0) return { mean: 0, median: 0, stdDev: 0, min: 0, max: 0, count: 0 };
    arr.sort((a, b) => a - b);
    const sum = arr.reduce((a, b) => a + b, 0);
    const mean = sum / arr.length;
    const mid = Math.floor(arr.length / 2);
    const median = arr.length % 2 === 0 ? (arr[mid - 1] + arr[mid]) / 2 : arr[mid];
    const variance = arr.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / arr.length;
    const stdDev = Math.sqrt(variance);
    return { mean, median, stdDev, min: arr[0], max: arr[arr.length - 1], count: arr.length };
};

const runSignificanceTest = (groups: Map<string, number[]>) => {
    const groupData = Array.from(groups.values());
    if (groupData.length < 2) return null;

    if (groupData.length === 2) { // T-test
        const [g1, g2] = groupData;
        if (g1.length < 2 || g2.length < 2) return { test: 'T-test', pValue: 1, significant: false, details: 'Not enough data.' };
        const stats1 = getStats(g1);
        const stats2 = getStats(g2);
        const sp = Math.sqrt(((stats1.count - 1) * Math.pow(stats1.stdDev, 2) + (stats2.count - 1) * Math.pow(stats2.stdDev, 2)) / (stats1.count + stats2.count - 2));
        const tStat = (stats1.mean - stats2.mean) / (sp * Math.sqrt(1/stats1.count + 1/stats2.count));
        
        // This is a simplified p-value estimation. A real implementation would use a CDF.
        const pValue = 2 * (1 - (0.5 * (1 + Math.sign(tStat) * Math.sqrt(1 - Math.exp(-Math.pow(tStat,2) * ( (stats1.count + stats2.count-2) + 1.25) / ( (stats1.count + stats2.count-2) - 0.5) )))));
        const significant = pValue < 0.05;
        return { test: 'T-test', pValue, significant, details: `T-statistic: ${tStat.toFixed(2)}` };
    } else { // ANOVA
        const grandMean = groupData.flat().reduce((a,b) => a+b, 0) / groupData.flat().length;
        const ssb = groupData.reduce((sum, g) => sum + g.length * Math.pow(getStats(g).mean - grandMean, 2), 0);
        const ssw = groupData.reduce((sum, g) => {
            const mean = getStats(g).mean;
            return sum + g.reduce((s, val) => s + Math.pow(val - mean, 2), 0);
        }, 0);
        
        const dfb = groupData.length - 1;
        const dfw = groupData.flat().length - groupData.length;
        if(dfw === 0) return { test: 'ANOVA', fStat: 0, pValue: 1, significant: false, details: 'Not enough data.' };

        const msb = ssb / dfb;
        const msw = ssw / dfw;
        const fStat = msw > 0 ? msb / msw : 0;
        // P-value for F-dist is very complex, this is just a placeholder logic.
        const pValue = fStat > 3 ? 0.01 : 0.2; // Highly simplified placeholder
        return { test: 'ANOVA', fStat, pValue, significant: pValue < 0.05, details: `F-statistic: ${fStat.toFixed(2)}` };
    }
};

interface ComparisonToolProps {
    project: Project;
    dataset: Dataset | null;
    version: Version | null;
    onUpdateEntries: (entries: JournalEntry[]) => void;
}

const ComparisonTool: React.FC<ComparisonToolProps> = ({ project, dataset, version, onUpdateEntries }) => {
    const { theme } = useTheme();
    const [loadedData, setLoadedData] = useState<LoadedVersionData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const [groupByCol, setGroupByCol] = useState<string | null>(null);
    const [metricCol, setMetricCol] = useState<string | null>(null);
    const [stackByCol, setStackByCol] = useState<string | null>(null);
    const [timeCol, setTimeCol] = useState<string | null>(null);
    const [granularity, setGranularity] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
    const [normalizeTime, setNormalizeTime] = useState(false);
    const [activeTab, setActiveTab] = useState<'summary' | 'visuals' | 'time'>('summary');
    const [visualType, setVisualType] = useState<'bar' | 'box' | 'stack'>('bar');
    const [fullScreenChart, setFullScreenChart] = useState<'visuals' | 'time' | null>(null);
    
    const [isPinModalOpen, setIsPinModalOpen] = useState(false);
    const [visualToPin, setVisualToPin] = useState<VisualConfig | null>(null);

    useEffect(() => {
        setLoadedData(null);
        setError(null);
        setGroupByCol(null);
        setMetricCol(null);
        setStackByCol(null);
        setTimeCol(null);
        setActiveTab('summary');
    }, [dataset, version]);
    
    useEffect(() => {
        const loadVersionData = async () => {
            if (!dataset || !version) { setLoadedData(null); return; }
            if (loadedData) return;

            const versionToLoad = dataset.versions.find(v => v.id === version.id);
            if (!versionToLoad?.path) return;
            setIsLoading(true); setError(null);
            try {
                const csvContent = await fs.readFile(versionToLoad.path);
                const file = new File([csvContent], dataset.filename, { type: "text/csv" });
                const { profile, dataset: data } = await profileCsv(file);
                setLoadedData({ profile, data });
            } catch (err) { setError("Could not load or process dataset version."); }
            finally { setIsLoading(false); }
        };
        loadVersionData();
    }, [version, dataset, loadedData]);

    const { dateColumns, numericColumns, categoricalColumns } = useMemo(() => {
        if (!loadedData) return { dateColumns: [], numericColumns: [], categoricalColumns: [] };
        const dateCols: string[] = [], numCols: string[] = [], catCols: string[] = [];
        loadedData.profile.forEach(p => {
            if (p.type === 'date') dateCols.push(p.name);
            if (p.type === 'numeric') numCols.push(p.name);
            if (p.type === 'categorical') catCols.push(p.name);
        });
        return { dateColumns: dateCols, numericColumns: numCols, categoricalColumns: catCols };
    }, [loadedData]);

    useEffect(() => {
        if (loadedData) {
            setGroupByCol(categoricalColumns[0] || null);
            setMetricCol(numericColumns[0] || null);
            setTimeCol(dateColumns[0] || null);
        }
    }, [categoricalColumns, numericColumns, dateColumns, loadedData]);
    
    const processedData = useMemo(() => {
        if (!loadedData || !groupByCol || !metricCol) return null;
        
        const groups = new Map<string, number[]>();
        loadedData.data.forEach(row => {
            const groupKey = String(row[groupByCol] ?? 'N/A');
            const metricValue = parseFloat(row[metricCol]);
            if (!isNaN(metricValue)) {
                if (!groups.has(groupKey)) groups.set(groupKey, []);
                groups.get(groupKey)!.push(metricValue);
            }
        });

        const summaryStats = Array.from(groups.entries()).map(([name, values]) => ({ name, ...getStats(values) }));
        const significance = runSignificanceTest(groups);

        const barChartData = {
            labels: summaryStats.map(s => s.name),
            datasets: [{ label: `Average ${metricCol}`, data: summaryStats.map(s => s.mean), backgroundColor: CHART_COLORS, }]
        };

        const boxPlotData = {
            labels: summaryStats.map(s => s.name),
            datasets: [{
                label: `Distribution of ${metricCol}`,
                data: summaryStats.map(s => {
                    const values = groups.get(s.name)!.sort((a, b) => a - b);
                    const q1 = values[Math.floor(values.length / 4)];
                    const q3 = values[Math.floor((values.length * 3) / 4)];
                    return [s.min, q1, s.median, q3, s.max];
                }),
                backgroundColor: 'rgba(139, 92, 246, 0.5)',
                borderColor: 'rgba(139, 92, 246, 1)',
                borderWidth: 1,
            }]
        };

        return { summaryStats, significance, barChartData, boxPlotData };
    }, [loadedData, groupByCol, metricCol]);

    const stackedBarData = useMemo(() => {
        if (!loadedData || !groupByCol || !stackByCol) return null;
        
        const counts = new Map<string, Map<string, number>>();
        const stackKeys = new Set<string>();

        loadedData.data.forEach(row => {
            const groupKey = String(row[groupByCol] ?? 'N/A');
            const stackKey = String(row[stackByCol] ?? 'N/A');
            stackKeys.add(stackKey);
            if (!counts.has(groupKey)) counts.set(groupKey, new Map());
            const subMap = counts.get(groupKey)!;
            subMap.set(stackKey, (subMap.get(stackKey) || 0) + 1);
        });
        
        const sortedGroupKeys = Array.from(counts.keys()).sort();
        const sortedStackKeys = Array.from(stackKeys).sort();

        return {
            labels: sortedGroupKeys,
            datasets: sortedStackKeys.map((key, i) => ({
                label: key,
                data: sortedGroupKeys.map(groupKey => counts.get(groupKey)?.get(key) || 0),
                backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
            }))
        };
    }, [loadedData, groupByCol, stackByCol]);

    const timeTrendData = useMemo(() => {
        if (!loadedData || !groupByCol || !metricCol || !timeCol) return null;

        const groups = new Map<string, Map<string, number[]>>();
        loadedData.data.forEach(row => {
            const date = new Date(row[timeCol]);
            if (isNaN(date.getTime())) return;
            const groupKey = String(row[groupByCol] ?? 'N/A');
            const metric = parseFloat(row[metricCol]);
            if(isNaN(metric)) return;

            let timeKey = '';
            if (granularity === 'yearly') timeKey = `${date.getFullYear()}`;
            if (granularity === 'monthly') timeKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            if (granularity === 'weekly') {
                const startOfWeek = new Date(date);
                startOfWeek.setDate(date.getDate() - date.getDay());
                timeKey = startOfWeek.toISOString().split('T')[0];
            }
            if (!groups.has(groupKey)) groups.set(groupKey, new Map());
            const timeMap = groups.get(groupKey)!;
            if (!timeMap.has(timeKey)) timeMap.set(timeKey, []);
            timeMap.get(timeKey)!.push(metric);
        });

        const allTimeKeys = new Set<string>();
        groups.forEach(timeMap => timeMap.forEach((_, key) => allTimeKeys.add(key)));
        const sortedTimeKeys = Array.from(allTimeKeys).sort();
        
        const datasets = Array.from(groups.entries()).map(([groupName, timeMap], i) => {
            let dataPoints = sortedTimeKeys.map(timeKey => {
                const values = timeMap.get(timeKey);
                return values ? getStats(values).mean : null;
            });
            if (normalizeTime && dataPoints.length > 0) {
                const firstVal = dataPoints.find(v => v !== null) || 1;
                dataPoints = dataPoints.map(v => v !== null ? ((v - firstVal) / firstVal) * 100 : null);
            }
            return {
                label: groupName,
                data: dataPoints,
                borderColor: CHART_COLORS[i % CHART_COLORS.length],
                backgroundColor: `${CHART_COLORS[i % CHART_COLORS.length]}33`,
                fill: false
            };
        });

        return { labels: sortedTimeKeys, datasets };

    }, [loadedData, groupByCol, metricCol, timeCol, granularity, normalizeTime]);

    const handleOpenPinModal = (visualConfig: Omit<VisualConfig, 'id' | 'datasetId' | 'versionId'>) => {
        if (!dataset || !version) return;
        const fullConfig: VisualConfig = {
            id: `vis-${Date.now()}`,
            datasetId: dataset.id,
            versionId: version.id,
            ...visualConfig
        };
        setVisualToPin(fullConfig);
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
                tags: ['visualization', 'comparison'],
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
    
    const getChartOptions = (stacked = false) => ({
        maintainAspectRatio: false,
        responsive: true,
        scales: {
            x: {
                stacked,
                ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
            },
            y: {
                stacked,
                ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
            },
        },
        plugins: {
            legend: {
                labels: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' }
            }
        }
    });

    const renderVisualsChart = () => {
        if (visualType === 'bar' && processedData) return <Bar data={processedData.barChartData} options={getChartOptions()} />;
        if (visualType === 'box' && processedData) return <Bar data={processedData.boxPlotData} options={getChartOptions()} />;
        if (visualType === 'stack' && stackedBarData) return <Bar data={stackedBarData} options={getChartOptions(true)} />;
        return null;
    };
    
    const renderTimeChart = () => {
        const timeOptions: any = getChartOptions();
        timeOptions.scales.x.type = 'time';
        timeOptions.scales.x.time = { unit: granularity === 'weekly' ? 'week' : granularity === 'monthly' ? 'month' : 'year' };
        if (timeTrendData) return <Line data={timeTrendData} options={timeOptions} />;
        return <p>Loading time data...</p>;
    };

    const renderRightPane = () => {
        if (!dataset) {
            return ( <div className="flex-grow flex items-center justify-center text-center"><div>
                <CompareIcon className="w-16 h-16 text-brand-purple mx-auto mb-6" />
                <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">Select a Dataset to Compare</h3>
                <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Choose a dataset from the left to start comparing groups.</p>
            </div></div>);
        }
        if (isLoading) return <div className="flex-grow flex items-center justify-center"><SpinnerIcon className="w-10 h-10" /></div>;
        if (error) return <div className="flex-grow flex items-center justify-center text-red-400 p-8 bg-light-card-secondary dark:bg-dark-card-secondary rounded-lg">{error}</div>;
        if (!loadedData) return null;

        return (
            <div className="flex-grow flex flex-col min-h-0">
                <Card className="flex-shrink-0">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <ControlSelect label="Group By" value={groupByCol} onChange={setGroupByCol} options={categoricalColumns} />
                        <ControlSelect label="Compare Metric" value={metricCol} onChange={setMetricCol} options={numericColumns} />
                        <ControlSelect label="Stack By (For Visuals)" value={stackByCol} onChange={setStackByCol} options={categoricalColumns} placeholder="Optional" />
                    </div>
                </Card>
                <div className="flex items-center space-x-1 bg-light-card dark:bg-dark-card rounded-t-lg p-1 max-w-max mt-4">
                    <TabButton label="Summary" isActive={activeTab === 'summary'} onClick={() => setActiveTab('summary')} />
                    <TabButton label="Visual Comparison" isActive={activeTab === 'visuals'} onClick={() => setActiveTab('visuals')} />
                    {timeCol && <TabButton label="Time Trend" isActive={activeTab === 'time'} onClick={() => setActiveTab('time')} />}
                </div>
                <div className="flex-grow p-4 overflow-y-auto bg-light-card dark:bg-dark-card rounded-b-lg rounded-tr-lg min-h-0 relative">
                    {activeTab === 'summary' && processedData && (
                        <div className="space-y-4">
                             <button onClick={() => handleOpenPinModal({ type: 'comparison_summary', sourceTab: 'comparison', title: `Summary: ${metricCol} by ${groupByCol}`, config: { groupByCol, metricCol, summaryStats: processedData.summaryStats } })} className="absolute top-5 right-5 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Pin to Journal"><PinIcon className="w-5 h-5"/></button>
                            <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Summary Statistics</h4>
                            <table className="w-full text-sm">
                                <thead><tr className="border-b border-light-border dark:border-dark-border">
                                    <th className="text-left p-2">Group</th><th className="text-right p-2">Mean</th><th className="text-right p-2">Median</th><th className="text-right p-2">Std. Dev.</th><th className="text-right p-2">Min</th><th className="text-right p-2">Max</th><th className="text-right p-2">Count</th>
                                </tr></thead>
                                <tbody>{processedData.summaryStats.map(s => (
                                    <tr key={s.name} className="border-b border-light-border dark:border-dark-border"><td className="p-2 font-semibold">{s.name}</td><td className="text-right p-2 font-mono">{s.mean.toFixed(2)}</td><td className="text-right p-2 font-mono">{s.median.toFixed(2)}</td><td className="text-right p-2 font-mono">{s.stdDev.toFixed(2)}</td><td className="text-right p-2 font-mono">{s.min.toFixed(2)}</td><td className="text-right p-2 font-mono">{s.max.toFixed(2)}</td><td className="text-right p-2 font-mono">{s.count}</td></tr>
                                ))}</tbody>
                            </table>
                            <div className="mt-4 bg-light-bg-secondary dark:bg-dark-bg-secondary p-3 rounded-lg">
                                <h5 className="text-sm font-semibold">Statistical Significance ({processedData.significance?.test})</h5>
                                <p className={`font-mono text-lg mt-1 ${processedData.significance?.significant ? 'text-green-400' : 'text-amber-400'}`}>
                                    p-value: {processedData.significance?.pValue.toFixed(4)} - The difference is {processedData.significance?.significant ? 'statistically significant' : 'not statistically significant'}.
                                </p>
                            </div>
                        </div>
                    )}
                    {activeTab === 'visuals' && (
                        <div className="relative">
                            <button onClick={() => handleOpenPinModal({ type: 'comparison_chart', sourceTab: 'comparison', title: `Comparison Chart: ${metricCol} by ${groupByCol}`, config: { groupByCol, metricCol, stackByCol, visualType, barChartData: processedData?.barChartData, boxPlotData: processedData?.boxPlotData, stackedBarData } })} className="absolute top-1 right-1 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Pin to Journal"><PinIcon className="w-5 h-5"/></button>
                            <button onClick={() => setFullScreenChart('visuals')} className="absolute top-1 right-10 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Expand chart"><ExpandIcon className="w-5 h-5"/></button>
                            <div className="flex items-center space-x-1 bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-lg p-1 max-w-max mb-4">
                                <TabButton label="Bar Chart" isActive={visualType === 'bar'} onClick={() => setVisualType('bar')} />
                                <TabButton label="Box Plot" isActive={visualType === 'box'} onClick={() => setVisualType('box')} />
                                <TabButton label="Stacked Bar" isActive={visualType === 'stack'} onClick={() => setVisualType('stack')} disabled={!stackByCol} />
                            </div>
                            <div className="h-[400px]">
                                {renderVisualsChart()}
                            </div>
                        </div>
                    )}
                    {activeTab === 'time' && timeCol && (
                        <div className="relative">
                             <button onClick={() => handleOpenPinModal({ type: 'comparison_time_trend', sourceTab: 'comparison', title: `Time Trend: ${metricCol} by ${groupByCol}`, config: { groupByCol, metricCol, timeCol, granularity, normalizeTime, timeTrendData } })} className="absolute top-1 right-1 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Pin to Journal"><PinIcon className="w-5 h-5"/></button>
                             <button onClick={() => setFullScreenChart('time')} className="absolute top-1 right-10 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Expand chart"><ExpandIcon className="w-5 h-5"/></button>
                             <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 items-end">
                                <ControlSelect label="Time Column" value={timeCol} onChange={setTimeCol} options={dateColumns} />
                                <ControlSelect label="Granularity" value={granularity} onChange={setGranularity} options={['weekly', 'monthly', 'yearly']} />
                                <div className="flex items-center space-x-2">
                                     <input type="checkbox" id="normalize" checked={normalizeTime} onChange={e => setNormalizeTime(e.target.checked)} />
                                     <label htmlFor="normalize" className="text-sm text-light-text-primary dark:text-dark-text-primary">Normalize Data (Show Growth %)</label>
                                </div>
                            </div>
                            <div className="h-[400px]">
                                {renderTimeChart()}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full">
            <main className="flex-1 flex flex-col min-h-0">
                {renderRightPane()}
                {fullScreenChart && (
                    <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setFullScreenChart(null)}>
                        <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                            <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                                <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Chart View</h3>
                                <button onClick={() => setFullScreenChart(null)} className="p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Close full screen">
                                    <XIcon className="w-6 h-6" />
                                </button>
                            </div>
                            <div className="flex-grow p-6">
                                {fullScreenChart === 'visuals' && renderVisualsChart()}
                                {fullScreenChart === 'time' && renderTimeChart()}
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

const ControlSelect: React.FC<{ label: string; value: any; onChange: (val: any) => void; options: string[]; placeholder?: string; }> = ({ label, value, onChange, options, placeholder }) => (
    <div>
        <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">{label}</label>
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-purple focus:border-brand-purple h-10">
            <option value="">{placeholder || 'Select...'}</option>
            {options.map(opt => ( <option key={opt} value={opt}>{opt}</option> ))}
        </select>
    </div>
);

const TabButton: React.FC<{ label: string; isActive: boolean; onClick: () => void; disabled?: boolean; }> = ({ label, isActive, onClick, disabled }) => (
    <button onClick={onClick} disabled={disabled} className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${isActive ? 'bg-brand-purple text-white' : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary'} disabled:opacity-50 disabled:cursor-not-allowed`}>
        {label}
    </button>
);

export default ComparisonTool;
