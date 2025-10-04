import React, { useState, useEffect, useMemo } from 'react';
import { Project, Dataset, Version, ColumnProfile, DataQualityWarning, JournalEntry, VisualConfig } from '../types';
import Card from './Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './Table';
import { fs } from '../lib/file-system';
import { profileCsv } from '../lib/api';
import { WarningIcon } from './icons/WarningIcon';
import ToggleSwitch from './ToggleSwitch';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { ExpandIcon } from './icons/ExpandIcon';
import { XIcon } from './icons/XIcon';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  TimeScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { PinIcon } from './icons/PinIcon';
import PinToJournalModal from './PinToJournalModal';
import { useTheme } from '../contexts/ThemeContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  TimeScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

const processChartDataForChartJS = ({ chartData, vizChartType, xProfile, histogramBinCount, timelineGranularity }: any) => {
    if (!vizChartType || !xProfile || !chartData) {
        return null;
    }

    try {
        let labels: any[] = [];
        let dataPoints: any[] = [];
        let chartOptions: any = {};
        let datasetLabel = "Count";

        switch (vizChartType) {
            case 'Histogram': {
                datasetLabel = "Frequency";
                const data = chartData.map((row: any) => row[xProfile.name]).filter((v: any) => v !== null && v !== undefined);
                if (data.length === 0) break;
                const min = Math.min(...data);
                const max = Math.max(...data);
                if (min === max) {
                    labels = [`${min}`];
                    dataPoints = [data.length];
                    break;
                }
                const binWidth = (max - min) / histogramBinCount;
                const bins = Array(histogramBinCount).fill(0);
                labels = Array(histogramBinCount).fill(0).map((_, i) => `${(min + i * binWidth).toFixed(1)}-${(min + (i + 1) * binWidth).toFixed(1)}`);
                
                data.forEach((val: number) => {
                    let binIndex = Math.floor((val - min) / binWidth);
                    if (binIndex === histogramBinCount) binIndex--;
                    if (bins[binIndex] !== undefined) bins[binIndex]++;
                });
                dataPoints = bins;
                break;
            }
            case 'Bar Chart': {
                const data = chartData.map((row: any) => row[xProfile.name]).filter((v: any) => v !== null && v !== undefined);
                const counts = data.reduce((acc: any, val: any) => {
                    acc[val] = (acc[val] || 0) + 1;
                    return acc;
                }, {});

                const sorted = Object.entries(counts).sort((a: any, b: any) => b[1] - a[1]);
                let finalData;
                if (sorted.length > 15) {
                    const top14 = sorted.slice(0, 14);
                    const otherCount = sorted.slice(14).reduce((sum, item: any) => sum + item[1], 0);
                    finalData = [...top14, ['Other', otherCount]];
                } else {
                    finalData = sorted;
                }
                labels = finalData.map(item => item[0]);
                dataPoints = finalData.map(item => item[1]);
                break;
            }
            case 'Timeline': {
                const data = chartData.map((row: any) => row[xProfile.name]).filter((v: any) => v !== null && v !== undefined);
                const format = timelineGranularity === 'month' ? 
                    (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : 
                    (d: Date) => `${d.getFullYear()}`;
                    
                const counts = data.reduce((acc: any, val: any) => {
                    const date = new Date(val);
                    if (!isNaN(date.getTime())) {
                        const key = format(date);
                        acc[key] = (acc[key] || 0) + 1;
                    }
                    return acc;
                }, {});

                const sorted = Object.entries(counts).sort((a: any, b: any) => a[0].localeCompare(b[0]));
                labels = sorted.map(item => item[0]);
                dataPoints = sorted.map(item => item[1]);
                break;
            }
            case 'Text Length Distribution': {
                 datasetLabel = "Frequency";
                 const data = chartData.map((row: any) => row[xProfile.name]).filter((v: any) => v !== null && v !== undefined);
                 const lengths = data.map((s: any) => s ? String(s).length : 0);
                 if (lengths.length === 0) break;
                 const min = Math.min(...lengths);
                 const max = Math.max(...lengths);
                 if (min === max) {
                    labels = [`${min}`];
                    dataPoints = [lengths.length];
                    break;
                 }
                 const binCount = 10;
                 const binWidth = (max - min) / binCount;
                 const bins = Array(binCount).fill(0);
                 labels = Array(binCount).fill(0).map((_, i) => `${Math.round(min + i * binWidth)}-${Math.round(min + (i + 1) * binWidth)}`);

                 lengths.forEach((val: number) => {
                     let binIndex = Math.floor((val - min) / binWidth);
                     if (binIndex === binCount) binIndex--;
                     if(bins[binIndex] !== undefined) bins[binIndex]++;
                 });
                 dataPoints = bins;
                break;
            }
        }

        return {
            labels,
            datasets: [{
                label: datasetLabel,
                data: dataPoints,
                backgroundColor: '#8B5CF6',
                borderColor: '#7C3AED',
                borderWidth: 1,
                borderRadius: 4,
            }],
            chartOptions
        };
    } catch (error) {
        console.error("Error processing chart data:", error);
        return { labels: [], datasets: [] };
    }
};


// Sub-component to display the actual profile of a loaded version
export const ProfileDisplay: React.FC<{ version: Version; dataset: Dataset; project: Project; onUpdateEntries: (entries: JournalEntry[]) => void; }> = ({ version, dataset, project, onUpdateEntries }) => {
  const { theme } = useTheme();
  const [showInfoWarnings, setShowInfoWarnings] = useState(true);
  
  const [vizXColumn, setVizXColumn] = useState<string | null>(null);
  const [vizChartType, setVizChartType] = useState<string>('');
  const [isVizLoading, setIsVizLoading] = useState(false);
  const [processedVizData, setProcessedVizData] = useState<any>(null);
  const [isVizFullScreen, setIsVizFullScreen] = useState(false);

  const [histogramBinCount, setHistogramBinCount] = useState(10);
  const [timelineGranularity, setTimelineGranularity] = useState<'month' | 'year'>('month');

  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [visualToPin, setVisualToPin] = useState<VisualConfig | null>(null);

  const profileMap = useMemo(() => {
    if (!version.profile) return new Map<string, ColumnProfile>();
    return new Map(version.profile.map(p => [p.name, p]));
  }, [version.profile]);
  
  const compatibleChartTypes = useMemo(() => {
    const xProfile = vizXColumn ? profileMap.get(vizXColumn) : null;
    const types: string[] = [];
    if (!xProfile) return types;

    if (xProfile.type === 'numeric') types.push('Histogram');
    if (xProfile.type === 'categorical') types.push('Bar Chart');
    if (xProfile.type === 'date') types.push('Timeline');
    if (xProfile.type === 'text') types.push('Text Length Distribution');
    
    return types;
  }, [vizXColumn, profileMap]);

  useEffect(() => {
    if (version.profile && version.profile.length > 0 && !vizXColumn) {
      setVizXColumn(version.profile[0].name);
    }
  }, [version.profile, vizXColumn]);

  useEffect(() => {
    if (compatibleChartTypes.length > 0 && !compatibleChartTypes.includes(vizChartType)) {
        setVizChartType(compatibleChartTypes[0]);
    } else if (compatibleChartTypes.length === 0) {
        setVizChartType('');
    }
  }, [compatibleChartTypes, vizChartType]);

  useEffect(() => {
    if (!vizChartType || !vizXColumn || !version.data) {
        setProcessedVizData(null);
        return;
    }
    setIsVizLoading(true);
    const timerId = setTimeout(() => {
        const xProfile = profileMap.get(vizXColumn!);
        const result = processChartDataForChartJS({
            chartData: version.data,
            vizChartType,
            xProfile,
            histogramBinCount,
            timelineGranularity,
        });
        setProcessedVizData(result);
        setIsVizLoading(false);
    }, 50);
    return () => clearTimeout(timerId);
  }, [version.data, vizXColumn, vizChartType, profileMap, histogramBinCount, timelineGranularity]);
  
  const handleOpenPinModal = () => {
    if (!vizXColumn || !vizChartType || !processedVizData) return;
    
    const config: VisualConfig = {
        id: `vis-${Date.now()}`,
        type: 'profiler_chart',
        sourceTab: 'profiler',
        title: `${vizChartType} of ${vizXColumn}`,
        datasetId: dataset.id,
        versionId: version.id,
        config: {
            vizXColumn,
            vizChartType,
            histogramBinCount,
            timelineGranularity,
            processedVizData,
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
            tags: ['visualization', 'profiler'],
            createdAt: new Date().toISOString(),
            pinnedVisuals: [visualToPin]
        };
        updatedEntries.push(newEntry);
    } else {
        updatedEntries = updatedEntries.map(entry => {
            if (entry.id === entryId) {
                return {
                    ...entry,
                    pinnedVisuals: [...(entry.pinnedVisuals || []), visualToPin]
                };
            }
            return entry;
        });
    }
    
    onUpdateEntries(updatedEntries);
    setIsPinModalOpen(false);
    setVisualToPin(null);
  };

  if (!version.profile || !version.data) {
    return <Card><div className="p-8 text-center text-light-text-secondary dark:text-dark-text-secondary">Version data is not loaded.</div></Card>;
  }

  const summaryStats = useMemo(() => {
    if (!version.profile || !version.data) return null;
    const totalCells = version.rowCount * version.headers.length;
    const totalNulls = version.profile.reduce((sum, col) => sum + col.stats.nulls, 0);
    const missingPercentage = totalCells > 0 ? (totalNulls / totalCells) * 100 : 0;
    const uniqueRows = new Set(version.data.map(row => JSON.stringify(row)));
    const duplicateRowCount = version.data.length - uniqueRows.size;
    const typeCounts = version.profile.reduce((acc, col) => {
        acc[col.type] = (acc[col.type] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    return {
        rows: version.rowCount,
        columns: version.headers.length,
        missingPercentage: missingPercentage.toFixed(2),
        duplicateRows: duplicateRowCount,
        typeCounts,
    };
  }, [version]);

  const SummaryStat: React.FC<{ label: string; value: string | number; }> = ({ label, value }) => (
      <div className="bg-light-bg-secondary dark:bg-dark-bg-secondary p-4 rounded-lg">
          <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">{label}</p>
          <p className="text-2xl font-semibold text-light-text-primary dark:text-dark-text-primary mt-1">{value}</p>
      </div>
  );

  const renderMetric = (metricName: string, value: any) => (
    <div className="flex justify-between text-sm py-1">
        <span className="text-light-text-secondary dark:text-dark-text-secondary">{metricName}</span>
        <span className="font-mono text-light-text-primary dark:text-dark-text-primary">{value ?? 'N/A'}</span>
    </div>
  );

  const renderWarnings = (warnings: DataQualityWarning[]) => (
    <div className="mt-4 pt-3 border-t border-light-border dark:border-dark-border/50 space-y-2">
      {warnings.map((warning, index) => (
        <div key={index} className={`flex items-start space-x-2 text-xs ${warning.level === 'warning' ? 'text-amber-400' : 'text-sky-400'}`}>
          <WarningIcon className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{warning.message}</span>
        </div>
      ))}
    </div>
  );
  
  const VisualizationRenderer = () => {
    if (!processedVizData || !processedVizData.datasets || processedVizData.datasets[0].data.length === 0) {
        return <p className="text-center text-light-text-secondary dark:text-dark-text-secondary py-8">No data to display for this visualization.</p>;
    }
    
    const baseOptions = {
        maintainAspectRatio: false,
        responsive: true,
        plugins: {
            legend: { display: false, labels: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' } },
            tooltip: {
                backgroundColor: theme === 'dark' ? '#1F2937' : '#FFFFFF',
                titleColor: theme === 'dark' ? '#F9FAFB' : '#111827',
                bodyColor: theme === 'dark' ? '#D1D5DB' : '#374151',
                borderColor: theme === 'dark' ? '#374151' : '#E5E7EB',
                borderWidth: 1,
            },
        },
        scales: {
            x: {
                ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280', font: { size: 10 } },
                grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
            },
            y: {
                ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280', font: { size: 10 } },
                grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
            },
        },
    };

    const chartOptions = {
        ...baseOptions,
        ...processedVizData.chartOptions,
        scales: {
            x: { ...baseOptions.scales.x, ...processedVizData.chartOptions?.scales?.x },
            y: { ...baseOptions.scales.y, ...processedVizData.chartOptions?.scales?.y },
        }
    };

    let chartComponent = <p className="text-center text-light-text-secondary dark:text-dark-text-secondary py-8">Select a valid column and chart type.</p>;

    switch (vizChartType) {
        case 'Histogram':
        case 'Text Length Distribution':
        case 'Timeline':
             chartComponent = <Bar options={chartOptions} data={processedVizData} />;
             break;
        case 'Bar Chart':
            chartComponent = <Bar options={{ ...chartOptions, indexAxis: 'y' as const }} data={processedVizData} />;
            break;
    }

    return (
        <div className="w-full h-full flex flex-col">
            <div className="flex justify-end mb-2 h-8">
                {vizChartType === 'Histogram' && (
                    <div className="flex items-center space-x-4">
                        <label htmlFor="bins-slider" className="text-sm text-light-text-secondary dark:text-dark-text-secondary">Bins: {histogramBinCount}</label>
                        <input id="bins-slider" type="range" min="5" max="30" value={histogramBinCount} onChange={e => setHistogramBinCount(Number(e.target.value))} className="w-48" />
                    </div>
                )}
                {vizChartType === 'Timeline' && (
                     <select value={timelineGranularity} onChange={e => setTimelineGranularity(e.target.value as 'month' | 'year')} className="bg-light-bg dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-1.5 text-sm text-light-text-primary dark:text-dark-text-primary">
                        <option value="month">By Month</option>
                        <option value="year">By Year</option>
                    </select>
                )}
            </div>
            <div className="flex-grow">
                 {chartComponent}
            </div>
        </div>
    );
  };
  

  return (
    <div className="animate-fade-in">
      <h3 className="text-2xl font-bold mb-1 text-light-text-primary dark:text-dark-text-primary">{dataset.filename}</h3>
      <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-6">Displaying profile for version: <span className="font-semibold text-brand-purple">{version.name}</span></p>
      
      <Card>
          <div className="flex justify-between items-center mb-4">
              <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Dataset Overview</h4>
              <div className="flex items-center space-x-2">
                  <span className="text-sm text-light-text-secondary dark:text-dark-text-secondary">Show Info Warnings</span>
                  <ToggleSwitch
                      checked={showInfoWarnings}
                      onChange={setShowInfoWarnings}
                  />
              </div>
          </div>
          {summaryStats && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
                <SummaryStat label="Total Rows" value={summaryStats.rows.toLocaleString()} />
                <SummaryStat label="Total Columns" value={summaryStats.columns.toLocaleString()} />
                <SummaryStat label="Missing Values" value={`${summaryStats.missingPercentage}%`} />
                <SummaryStat label="Duplicate Rows" value={summaryStats.duplicateRows.toLocaleString()} />
                <div className="bg-light-bg-secondary dark:bg-dark-bg-secondary p-4 rounded-lg">
                  <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">Column Types</p>
                  <div className="mt-2 space-y-1 text-xs">
                    {Object.entries(summaryStats.typeCounts).map(([type, count]) => (
                      <div key={type} className="flex justify-between">
                        <span className="capitalize text-light-text-primary dark:text-dark-text-primary">{type}</span>
                        <span className="font-mono text-light-text-primary dark:text-dark-text-primary bg-light-border dark:bg-dark-border px-1.5 rounded">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
            </div>
          )}
          
          <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary mb-4">Column Analysis</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {version.profile.map((col: ColumnProfile) => {
                  const warningsToDisplay = showInfoWarnings
                      ? col.warnings
                      : col.warnings?.filter(w => w.level === 'warning');

                  return (
                      <div key={col.name} className="bg-light-bg-secondary dark:bg-dark-bg-secondary p-4 rounded-lg border border-light-border dark:border-dark-border flex flex-col">
                          <h5 className="font-bold text-brand-purple truncate">{col.name}</h5>
                          <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary mb-3 capitalize">{col.type}</p>
                          <div className="flex-grow">
                            {renderMetric('Missing Values', col.stats.nulls)}
                            {renderMetric('Unique Values', col.stats.unique)}
                            {col.type === 'numeric' && ( <>
                                {renderMetric('Mean', col.stats.mean?.toFixed(2))}
                                {renderMetric('Min', col.stats.min)}
                                {renderMetric('Max', col.stats.max)}
                            </>)}
                          </div>
                          {warningsToDisplay && warningsToDisplay.length > 0 && renderWarnings(warningsToDisplay)}
                      </div>
                  );
              })}
          </div>

          <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary mt-8 mb-4">Quick Visualizations</h4>
          <div className="bg-light-bg-secondary dark:bg-dark-bg-secondary p-6 rounded-lg border border-light-border dark:border-dark-border">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                      <label htmlFor="viz-x-col" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">X-Axis</label>
                      <select id="viz-x-col" value={vizXColumn || ''} onChange={(e) => setVizXColumn(e.target.value)}
                          className="w-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md p-2.5 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-purple focus:border-brand-purple">
                          <option value="" disabled>Select a column</option>
                          {version.profile.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                      </select>
                  </div>
                  <div>
                      <label htmlFor="viz-chart-type" className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">Chart Type</label>
                      <select id="viz-chart-type" value={vizChartType} onChange={(e) => setVizChartType(e.target.value)}
                          className="w-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md p-2.5 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-purple focus:border-brand-purple disabled:opacity-50" disabled={compatibleChartTypes.length === 0}>
                          {compatibleChartTypes.map(type => <option key={type} value={type}>{type}</option>)}
                      </select>
                  </div>
              </div>

              <div className="h-[450px] w-full pt-4 relative">
                 <button 
                    onClick={handleOpenPinModal}
                    className="absolute top-5 right-10 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-border dark:hover:bg-dark-border"
                    title="Pin to Journal"
                 >
                    <PinIcon className="w-5 h-5" />
                 </button>
                 <button 
                    onClick={() => setIsVizFullScreen(true)}
                    className="absolute top-5 right-2 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-border dark:hover:bg-dark-border"
                    title="Expand chart"
                 >
                    <ExpandIcon className="w-5 h-5" />
                 </button>
                 {isVizLoading && (
                    <div className="absolute inset-0 bg-light-bg-secondary/60 dark:bg-dark-bg-secondary/60 flex items-center justify-center z-10 animate-fade-in rounded-lg">
                        <div className="text-center">
                            <SpinnerIcon className="w-12 h-12 text-brand-purple mx-auto mb-4" />
                            <p className="text-light-text-primary dark:text-dark-text-primary text-lg font-semibold">Calculating...</p>
                        </div>
                    </div>
                )}
                <div className={`h-full w-full ${isVizLoading ? 'opacity-20 transition-opacity' : ''}`}>
                    <VisualizationRenderer />
                </div>
              </div>
          </div>


          <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary mt-8 mb-4">Data Preview (First 5 Rows)</h4>
          <Table>
            <TableHeader><TableRow>{version.headers.map(header => <TableHead key={header}>{header}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{version.data.slice(0, 5).map((row, index) => (
                <TableRow key={index}>{version.headers.map((header, cellIndex) => <TableCell key={cellIndex}>{row[header]}</TableCell>)}</TableRow>
            ))}</TableBody>
          </Table>
        </Card>

        {isVizFullScreen && (
            <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsVizFullScreen(false)}>
                <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                    <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                        <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Chart View: {vizChartType}</h3>
                        <button 
                            onClick={() => setIsVizFullScreen(false)} 
                            className="p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary"
                            title="Close full screen"
                        >
                            <XIcon className="w-6 h-6" />
                        </button>
                    </div>
                    <div className="flex-grow p-6 relative">
                         {isVizLoading && (
                            <div className="absolute inset-0 bg-light-card/80 dark:bg-dark-card/80 flex items-center justify-center z-10 animate-fade-in rounded-lg">
                                <div className="text-center">
                                    <SpinnerIcon className="w-12 h-12 text-brand-purple mx-auto mb-4" />
                                </div>
                            </div>
                        )}
                        <div className={`h-full w-full ${isVizLoading ? 'opacity-20' : ''}`}>
                           <VisualizationRenderer />
                        </div>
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


// Main component for the Data Profiler tool
interface DataProfilerProps {
    project: Project;
    dataset: Dataset | null;
    version: Version | null;
    onUpdateEntries: (entries: JournalEntry[]) => void;
}

const DataProfiler: React.FC<DataProfilerProps> = ({ project, dataset, version, onUpdateEntries }) => {
    const [loadedVersion, setLoadedVersion] = useState<Version | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const loadVersionData = async () => {
            if (!dataset || !version || !version.path) {
                setLoadedVersion(null);
                return;
            }
            
            // If the correct version is already loaded, do nothing.
            if (loadedVersion?.id === version.id) return;

            setIsLoading(true);
            setError(null);
            setLoadedVersion(null);
            try {
                const csvContent = await fs.readFile(version.path);
                const file = new File([csvContent], dataset.filename, { type: "text/csv" });
                const { profile, dataset: data, headers, rowCount } = await profileCsv(file);
                setLoadedVersion({ ...version, data, profile, headers, rowCount });
            } catch (err) {
                console.error("Failed to load version data:", err);
                setError("Could not load or process dataset version. The file might be corrupted.");
            } finally {
                setIsLoading(false);
            }
        };

        loadVersionData();
    }, [version, dataset, loadedVersion]);
    
    if (!dataset || !version) {
        // This case is handled by the placeholder in App.tsx, but as a fallback:
        return <div>Please select a dataset to view its profile.</div>;
    }
    
    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-full text-center">
                 <div>
                    <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary animate-pulse">Loading Profile...</h3>
                    <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Analyzing {dataset.filename}</p>
                </div>
            </div>
        );
    }
    if (error) {
        return (
            <div className="flex items-center justify-center h-full text-center">
                <div className="p-8 bg-light-card dark:bg-dark-card rounded-lg text-red-400">
                    <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Error</h3>
                    <p>{error}</p>
                </div>
            </div>
        );
    }
    if (loadedVersion) {
        return <ProfileDisplay version={loadedVersion} dataset={dataset} project={project} onUpdateEntries={onUpdateEntries} />;
    }

    return null;
};

export default DataProfiler;
