
import React, { useState, useEffect, useMemo } from 'react';
import { Project, VisualConfig, Dataset, Version } from '../types';
import { fs } from '../lib/file-system';
import { profileCsv } from '../lib/api';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { Bar, Line, Scatter, Pie } from 'react-chartjs-2';
import { ExpandIcon } from './icons/ExpandIcon';
import { XIcon } from './icons/XIcon';
import { useTheme } from '../contexts/ThemeContext';

// A cache to store loaded version data to avoid re-fetching
const dataCache = new Map<string, any>();

// --- Replicated Rendering logic from components ---
// This isn't ideal, but avoids creating new utility files per prompt constraints.

const getColorForCorrelation = (value: number | null) => {
    if (value === null || isNaN(value)) return 'bg-light-bg-secondary dark:bg-dark-bg-secondary';
    const alpha = Math.max(0.1, Math.abs(value));
    if (value > 0) return `rgba(139, 92, 246, ${alpha})`;
    return `rgba(236, 72, 153, ${alpha})`;
};

const PinnedVisualRenderer: React.FC<{ project: Project, visual: VisualConfig }> = ({ project, visual }) => {
    const { theme } = useTheme();
    const [loadedData, setLoadedData] = useState<any | null>(dataCache.get(visual.versionId) || null);
    const [isLoading, setIsLoading] = useState(!loadedData);
    const [error, setError] = useState<string | null>(null);
    const [isFullScreen, setIsFullScreen] = useState(false);

    useEffect(() => {
        const loadVisualData = async () => {
            if (loadedData) return;
            let targetDataset: Dataset | undefined;
            let targetVersion: Version | undefined;

            for (const collection of project.collections) {
                targetDataset = collection.datasets.find(d => d.id === visual.datasetId);
                if (targetDataset) {
                    targetVersion = targetDataset.versions.find(v => v.id === visual.versionId);
                    break;
                }
            }

            if (!targetDataset || !targetVersion || !targetVersion.path) {
                setError('Source dataset or version not found.');
                setIsLoading(false);
                return;
            }

            try {
                const csvContent = await fs.readFile(targetVersion.path);
                const file = new File([csvContent], targetDataset.filename, { type: "text/csv" });
                const { dataset } = await profileCsv(file);
                dataCache.set(visual.versionId, dataset);
                setLoadedData(dataset);
            } catch (err) {
                setError('Failed to load visualization data.');
            } finally {
                setIsLoading(false);
            }
        };
        loadVisualData();
    }, [project, visual, loadedData]);
    
    const getChartOptions = (options: any = {}) => {
        const baseOptions = {
            maintainAspectRatio: false,
            responsive: true,
            plugins: {
                legend: { labels: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' } },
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
        return { ...baseOptions, ...options };
    }

    const renderVisual = () => {
        if (isLoading) return <div className="h-full flex items-center justify-center"><SpinnerIcon className="w-8 h-8" /></div>;
        if (error) return <p className="text-red-400 text-sm text-center">{error}</p>;
        if (!loadedData) return <p className="text-light-text-secondary dark:text-dark-text-secondary text-sm text-center">No data available.</p>;

        try {
            const { config, type } = visual;
            
            switch (type) {
                case 'profiler_chart': {
                    const { processedVizData, vizChartType } = config;
                    if (!processedVizData) return <p>No data</p>;
                    const chartOptions = getChartOptions({ plugins: { legend: { display: false } }, indexAxis: (vizChartType === 'Bar Chart' ? 'y' as const : 'x' as const) });
                    return <Bar data={processedVizData} options={chartOptions} />;
                }
                case 'visualizer_chart': {
                    const { chartType, processedVizData } = config;
                    const chartOptions = getChartOptions({ plugins: { legend: { display: chartType === 'Pie Chart' } } });
                    switch (chartType) {
                        case 'Line Chart': case 'Area Chart': return <Line data={processedVizData} options={chartOptions} />;
                        case 'Scatter Plot': return <Scatter data={processedVizData} options={chartOptions} />;
                        case 'Pie Chart': return <Pie data={processedVizData} options={chartOptions} />;
                        default: return <Bar data={processedVizData} options={chartOptions} />;
                    }
                }
                case 'timeseries_chart': {
                     const { chartType, processedVizData, granularity } = config;
                     const ChartComponent = chartType === 'Line' || chartType === 'Area' ? Line : Bar;
                     const timeUnit = (granularity === 'daily' ? 'day' : granularity === 'weekly' ? 'week' : granularity === 'monthly' ? 'month' : 'year') as 'day' | 'week' | 'month' | 'year';
                     const chartOptions = getChartOptions({ scales: { x: { type: 'time' as const, time: { unit: timeUnit } } } });
                     return <ChartComponent options={chartOptions} data={processedVizData} />;
                }
                case 'correlation_heatmap': {
                    const { numericColumns, correlationMatrix, threshold } = config;
                    return (
                        <div className="overflow-auto h-full">
                          <div style={{ display: 'grid', gridTemplateColumns: `auto repeat(${numericColumns.length}, minmax(40px, 1fr))` }} className="text-xs">
                            <div />
                            {numericColumns.map((col: string) => <div key={col} className="p-1 font-bold text-light-text-secondary dark:text-dark-text-secondary truncate text-center" title={col}>{col}</div>)}
                            {numericColumns.map((rowCol: string, i: number) => (
                                <React.Fragment key={rowCol}>
                                    <div className="p-1 font-bold text-light-text-secondary dark:text-dark-text-secondary truncate" title={rowCol}>{rowCol}</div>
                                    {numericColumns.map((_col: string, j: number) => {
                                        const value = correlationMatrix[i][j];
                                        const isHighlighted = value !== null && Math.abs(value) >= threshold && i !== j;
                                        return (
                                            <div key={`${rowCol}-${_col}`} 
                                                className={`flex items-center justify-center h-10 border border-light-card dark:border-dark-card/20 ${isHighlighted ? 'ring-1 ring-yellow-400' : ''}`}
                                                style={{ backgroundColor: getColorForCorrelation(value) }}
                                            >
                                                <span className="text-white text-[10px] font-mono">{value?.toFixed(2) ?? '-'}</span>
                                            </div>
                                        );
                                    })}
                                </React.Fragment>
                            ))}
                          </div>
                        </div>
                    );
                }
                case 'correlation_scatter': {
                    const { chartData } = config;
                    return <Scatter data={chartData} options={getChartOptions()} />;
                }
                case 'correlation_cat_numeric': {
                    const { boxPlotData } = config;
                    return <Bar data={boxPlotData.chart} options={getChartOptions({ indexAxis: 'y' })} />;
                }
                case 'correlation_cat_cat': {
                    const { contingencyData } = config;
                    return <Bar data={contingencyData.chart} options={getChartOptions({ scales: { x: { stacked: true }, y: { stacked: true } } })} />;
                }
                case 'comparison_summary': {
                    const { summaryStats } = config;
                    return (
                        <table className="w-full text-xs text-light-text-secondary dark:text-dark-text-secondary">
                          <thead><tr className="border-b border-light-border dark:border-dark-border">
                              <th className="text-left p-1">Group</th><th className="text-right p-1">Mean</th><th className="text-right p-1">Median</th><th className="text-right p-1">Count</th>
                          </tr></thead>
                          <tbody>{summaryStats.map((s: any) => (
                              <tr key={s.name} className="border-b border-light-bg-secondary dark:border-dark-bg-secondary"><td className="p-1 font-semibold text-light-text-primary dark:text-dark-text-primary">{s.name}</td><td className="text-right p-1 font-mono">{s.mean.toFixed(2)}</td><td className="text-right p-1 font-mono">{s.median.toFixed(2)}</td><td className="text-right p-1 font-mono">{s.count}</td></tr>
                          ))}</tbody>
                        </table>
                    );
                }
                case 'comparison_chart': {
                     const { visualType, barChartData, boxPlotData, stackedBarData } = config;
                     if (visualType === 'bar' && barChartData) return <Bar data={barChartData} options={getChartOptions()} />;
                     if (visualType === 'box' && boxPlotData) return <Bar data={boxPlotData} options={getChartOptions()} />;
                     if (visualType === 'stack' && stackedBarData) return <Bar data={stackedBarData} options={getChartOptions({ scales: { x: { stacked: true }, y: { stacked: true } } })} />;
                     return <p>Unsupported comparison chart.</p>;
                }
                case 'comparison_time_trend': {
                    const { timeTrendData, granularity } = config;
                    const timeUnit = (granularity === 'weekly' ? 'week' : granularity === 'monthly' ? 'month' : 'year') as 'week' | 'month' | 'year';
                    const chartOptions = getChartOptions({ scales: { x: { type: 'time' as const, time: { unit: timeUnit } } } });
                    return <Line data={timeTrendData} options={chartOptions} />;
                }
                default:
                    return <p className="text-center text-sm text-light-text-secondary dark:text-dark-text-secondary">Rendering for '{type}' is not yet implemented.</p>;
            }
        } catch(e) {
            console.error("Error rendering pinned visual:", e);
            return <p className="text-red-400 text-sm text-center">Could not render this visualization.</p>;
        }
    };

    return (
        <>
            <div className="bg-light-bg-secondary dark:bg-dark-bg-secondary p-4 rounded-lg border border-light-border dark:border-dark-border">
                <h5 className="font-semibold text-brand-purple text-sm mb-2">{visual.title}</h5>
                <div className="h-64 relative">
                    <button onClick={() => setIsFullScreen(true)} className="absolute top-1 right-1 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-border dark:hover:bg-dark-border" title="Expand chart">
                        <ExpandIcon className="w-4 h-4" />
                    </button>
                    {renderVisual()}
                </div>
            </div>
            {isFullScreen && (
                <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsFullScreen(false)}>
                    <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                            <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">{visual.title}</h3>
                            <button onClick={() => setIsFullScreen(false)} className="p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Close full screen">
                                <XIcon className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="flex-grow p-6">
                            {renderVisual()}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default PinnedVisualRenderer;