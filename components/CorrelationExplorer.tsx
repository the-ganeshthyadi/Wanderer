import React, { useState, useEffect, useMemo } from 'react';
import { Project, Dataset, Version, ColumnProfile, JournalEntry, VisualConfig } from '../types';
import Card from './Card';
import { fs } from '../lib/file-system';
import { profileCsv } from '../lib/api';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { CorrelationIcon } from './icons/CorrelationIcon';
import { Bar, Scatter } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, BarElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import { PinIcon } from './icons/PinIcon';
import PinToJournalModal from './PinToJournalModal';
import { ExpandIcon } from './icons/ExpandIcon';
import { XIcon } from './icons/XIcon';
import { useTheme } from '../contexts/ThemeContext';

ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, Filler
);

interface LoadedVersionData {
    profile: ColumnProfile[];
    data: Record<string, any>[];
    headers: string[];
    rowCount: number;
}

const ControlSelect: React.FC<{ label: string; value: any; onChange: (val: any) => void; options: string[]; placeholder?: string; }> = ({ label, value, onChange, options, placeholder }) => (
    <div>
        <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">{label}</label>
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)}
            className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-purple focus:border-brand-purple h-10">
            <option value="">{placeholder || 'Select...'}</option>
            {options.map(opt => ( <option key={opt} value={opt} className="capitalize">{opt}</option> ))}
        </select>
    </div>
);

// --- Calculation Helpers ---
const pearsonCorrelation = (x: number[], y: number[]): number | null => {
    const validPairs = x.map((val, i) => [val, y[i]]).filter(([valX, valY]) => valX != null && valY != null && isFinite(valX) && isFinite(valY));
    const n = validPairs.length;
    if (n === 0) return null;
    const [xs, ys] = validPairs.reduce(([accX, accY], [valX, valY]) => {
        accX.push(valX);
        accY.push(valY);
        return [accX, accY];
    }, [[], []] as [number[], number[]]);

    const sumX = xs.reduce((a, b) => a + b, 0);
    const sumY = ys.reduce((a, b) => a + b, 0);
    const sumXY = xs.reduce((sum, val, i) => sum + val * ys[i], 0);
    const sumX2 = xs.reduce((sum, val) => sum + val * val, 0);
    const sumY2 = ys.reduce((sum, val) => sum + val * val, 0);

    const num = n * sumXY - sumX * sumY;
    const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    
    return den === 0 ? 0 : num / den;
};

// --- Sub-Components for each Tab ---

const NumericCorrelationMatrix: React.FC<{ numericColumns: string[]; data: any[]; onPin: (config: Omit<VisualConfig, 'id'|'datasetId'|'versionId'>) => void; }> = ({ numericColumns, data, onPin }) => {
    const [threshold, setThreshold] = useState(0.7);
    const [isFullScreen, setIsFullScreen] = useState(false);

    const correlationMatrix = useMemo(() => {
        const matrix: (number | null)[][] = Array(numericColumns.length).fill(null).map(() => Array(numericColumns.length).fill(null));
        const columnsData = numericColumns.map(col => data.map(row => parseFloat(row[col])));

        for (let i = 0; i < numericColumns.length; i++) {
            for (let j = i; j < numericColumns.length; j++) {
                const corr = pearsonCorrelation(columnsData[i], columnsData[j]);
                matrix[i][j] = corr;
                matrix[j][i] = corr;
            }
        }
        return matrix;
    }, [numericColumns, data]);

    const getColorForCorrelation = (value: number | null) => {
        if (value === null || isNaN(value)) return 'bg-light-bg-secondary dark:bg-dark-bg-secondary';
        const alpha = Math.max(0.1, Math.abs(value));
        if (value > 0) return `rgba(139, 92, 246, ${alpha})`; // Purple for positive
        return `rgba(236, 72, 153, ${alpha})`; // Pink for negative
    };

    const handlePin = () => {
        onPin({
            type: 'correlation_heatmap',
            sourceTab: 'correlation',
            title: `Correlation Matrix (Threshold: ${threshold.toFixed(2)})`,
            config: { numericColumns, threshold, correlationMatrix }
        });
    };

    const renderHeatmap = () => (
        <div className="overflow-auto h-full">
            <div style={{ display: 'grid', gridTemplateColumns: `auto repeat(${numericColumns.length}, 1fr)` }} className="text-xs">
                {/* Top Header */}
                <div />
                {numericColumns.map(col => <div key={col} className="p-2 font-bold text-light-text-secondary dark:text-dark-text-secondary truncate text-center" title={col}>{col}</div>)}
                
                {/* Rows */}
                {numericColumns.map((rowCol, i) => (
                    <React.Fragment key={rowCol}>
                        <div className="p-2 font-bold text-light-text-secondary dark:text-dark-text-secondary truncate" title={rowCol}>{rowCol}</div>
                        {numericColumns.map((col, j) => {
                            const value = correlationMatrix[i][j];
                            const isHighlighted = value !== null && Math.abs(value) >= threshold && i !== j;
                            return (
                                <div key={`${rowCol}-${col}`} 
                                     className={`flex items-center justify-center h-12 border border-light-card dark:border-dark-card/20 ${isHighlighted ? 'ring-2 ring-yellow-400' : ''}`}
                                     style={{ backgroundColor: getColorForCorrelation(value) }}
                                     title={`${rowCol} vs ${col}: ${value?.toFixed(3) ?? 'N/A'}`}
                                >
                                    <span className="text-white font-mono">{value?.toFixed(2) ?? '-'}</span>
                                </div>
                            );
                        })}
                    </React.Fragment>
                ))}
            </div>
        </div>
    );

    return (
        <>
            <Card>
                <div className="flex justify-between items-center mb-4">
                    <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Correlation Heatmap</h4>
                     <div className="flex items-center space-x-3">
                        <button onClick={() => setIsFullScreen(true)} className="p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Expand chart"><ExpandIcon className="w-5 h-5"/></button>
                        <button onClick={handlePin} className="p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Pin to Journal"><PinIcon className="w-5 h-5"/></button>
                        <label htmlFor="corr-threshold" className="text-sm text-light-text-secondary dark:text-dark-text-secondary">Highlight Threshold: {threshold.toFixed(2)}</label>
                        <input id="corr-threshold" type="range" min="0" max="1" step="0.05" value={threshold} onChange={e => setThreshold(parseFloat(e.target.value))} className="w-40" />
                    </div>
                </div>
                <div className="h-[450px]">
                   {renderHeatmap()}
                </div>
            </Card>
            {isFullScreen && (
                <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsFullScreen(false)}>
                    <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                            <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Correlation Heatmap</h3>
                            <button onClick={() => setIsFullScreen(false)} className="p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Close full screen">
                                <XIcon className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="flex-grow p-6">
                            {renderHeatmap()}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

const ScatterPlotExplorer: React.FC<{ numericColumns: string[], categoricalColumns: string[], data: any[], onPin: (config: Omit<VisualConfig, 'id'|'datasetId'|'versionId'>) => void; }> = ({ numericColumns, categoricalColumns, data, onPin }) => {
    const { theme } = useTheme();
    const [xCol, setXCol] = useState<string | null>(null);
    const [yCol, setYCol] = useState<string | null>(null);
    const [colorCol, setColorCol] = useState<string | null>(null);
    const [showTrendline, setShowTrendline] = useState(true);
    const [isFullScreen, setIsFullScreen] = useState(false);

    const linearRegression = (y: number[], x: number[]) => {
        const n = y.length;
        if (n === 0) return { m: 0, b: 0 };
        let sx = 0, sy = 0, sxy = 0, sxx = 0;
        for (let i = 0; i < n; i++) {
            sx += x[i]; sy += y[i]; sxy += x[i] * y[i]; sxx += x[i] * x[i];
        }
        const denominator = (n * sxx - sx * sx);
        if (denominator === 0) return { m: 0, b: sy / n }; // Vertical line case, return average y
        const m = (n * sxy - sx * sy) / denominator;
        const b = sy / n - m * sx / n;
        return { m, b };
    };

    useEffect(() => {
        setXCol(numericColumns[0] || null);
        setYCol(numericColumns[1] || null);
    }, [numericColumns]);

    const chartData = useMemo(() => {
        if (!xCol || !yCol) return null;
        
        const groups = new Map<string, { x: number, y: number }[]>();
        data.forEach(row => {
            const xVal = parseFloat(row[xCol]);
            const yVal = parseFloat(row[yCol]);
            const groupKey = colorCol ? String(row[colorCol] ?? 'N/A') : 'All Data';

            if (!isNaN(xVal) && !isNaN(yVal)) {
                if (!groups.has(groupKey)) groups.set(groupKey, []);
                groups.get(groupKey)!.push({ x: xVal, y: yVal });
            }
        });
        
        const CHART_COLORS = ['#8B5CF6', '#EC4899', '#22D3EE', '#FBBF24', '#34D399', '#A78BFA'];
        const datasets: any[] = Array.from(groups.entries()).map(([label, points], i) => ({
            label,
            data: points,
            backgroundColor: `${CHART_COLORS[i % CHART_COLORS.length]}B3`,
            type: 'scatter' as const,
        }));

        if (showTrendline) {
            Array.from(groups.entries()).forEach(([label, points], i) => {
                if (points.length < 2) return;
                const xs = points.map(p => p.x);
                const ys = points.map(p => p.y);
                const { m, b } = linearRegression(ys, xs);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                
                if (minX !== maxX) {
                    datasets.push({
                        label: `${label} Trendline`,
                        data: [{x: minX, y: m * minX + b}, {x: maxX, y: m * maxX + b}],
                        borderColor: CHART_COLORS[i % CHART_COLORS.length],
                        backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                        type: 'scatter' as const,
                        showLine: true,
                        pointRadius: 0,
                        borderWidth: 2,
                        fill: false,
                    });
                }
            });
        }
        
        return { datasets };
    }, [xCol, yCol, colorCol, data, showTrendline]);

    const handlePin = () => {
        if (!xCol || !yCol) return;
        onPin({
            type: 'correlation_scatter',
            sourceTab: 'correlation',
            title: `Scatter: ${yCol} vs ${xCol}`,
            config: { xCol, yCol, colorCol, showTrendline, chartData }
        });
    };

    const renderChart = () => {
      const options = { 
        maintainAspectRatio: false, 
        responsive: true,
        scales: {
            x: {
                ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
            },
            y: {
                ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
            },
        },
        plugins: { 
            legend: { 
                labels: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' } 
            } 
        }
      };
      return chartData ? <Scatter data={chartData} options={options} /> : <p className="text-center text-light-text-secondary dark:text-dark-text-secondary pt-16">Select X and Y axes to begin.</p>
    };

    return (
      <>
        <Card className="relative">
            <button onClick={handlePin} disabled={!chartData} className="absolute top-5 right-5 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary disabled:opacity-50" title="Pin to Journal"><PinIcon className="w-5 h-5"/></button>
            <button onClick={() => setIsFullScreen(true)} disabled={!chartData} className="absolute top-5 right-14 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary disabled:opacity-50" title="Expand chart"><ExpandIcon className="w-5 h-5"/></button>
            <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary mb-4">Scatter Plot Explorer</h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 items-end">
                <ControlSelect label="X-Axis" value={xCol} onChange={setXCol} options={numericColumns} />
                <ControlSelect label="Y-Axis" value={yCol} onChange={setYCol} options={numericColumns} />
                <ControlSelect label="Color By (Categorical)" value={colorCol} onChange={setColorCol} options={categoricalColumns} placeholder="Optional" />
                <div className="flex items-center space-x-2">
                     <input type="checkbox" id="trendline" checked={showTrendline} onChange={e => setShowTrendline(e.target.checked)} />
                     <label htmlFor="trendline" className="text-sm text-light-text-primary dark:text-dark-text-primary">Show Trendline</label>
                </div>
            </div>
            <div className="h-[450px]">
                {renderChart()}
            </div>
        </Card>
        {isFullScreen && (
            <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsFullScreen(false)}>
                <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                    <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                        <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Scatter Plot: {yCol} vs {xCol}</h3>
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
      </>
    );
};

const CategoricalAnalysis: React.FC<{ numericColumns: string[], categoricalColumns: string[], data: any[], onPin: (config: Omit<VisualConfig, 'id'|'datasetId'|'versionId'>) => void; }> = ({ numericColumns, categoricalColumns, data, onPin }) => {
    const { theme } = useTheme();
    const [mode, setMode] = useState<'num_cat' | 'cat_cat'>('num_cat');
    const [numCol, setNumCol] = useState<string | null>(null);
    const [catCol, setCatCol] = useState<string | null>(null);
    const [catCol1, setCatCol1] = useState<string | null>(null);
    const [catCol2, setCatCol2] = useState<string | null>(null);
    const [isFullScreen, setIsFullScreen] = useState(false);

    useEffect(() => {
        setNumCol(numericColumns[0] || null);
        setCatCol(categoricalColumns[0] || null);
        setCatCol1(categoricalColumns[0] || null);
        setCatCol2(categoricalColumns[1] || null);
    }, [numericColumns, categoricalColumns]);
    
    const boxPlotData = useMemo(() => {
        if (!numCol || !catCol) return null;
        const groups = new Map<string, number[]>();
        data.forEach(row => {
            const cat = String(row[catCol] ?? 'N/A');
            const num = parseFloat(row[numCol]);
            if (!isNaN(num)) {
                if (!groups.has(cat)) groups.set(cat, []);
                groups.get(cat)!.push(num);
            }
        });

        const labels: string[] = [];
        const boxData: any[] = [];
        const statsData: any[] = [];
        for (const [label, values] of groups.entries()) {
            if (values.length === 0) continue;
            labels.push(label);
            values.sort((a, b) => a - b);
            const min = values[0];
            const max = values[values.length - 1];
            const q1 = values[Math.floor(values.length / 4)];
            const median = values[Math.floor(values.length / 2)];
            const q3 = values[Math.floor((values.length * 3) / 4)];
            const mean = values.reduce((a, b) => a + b, 0) / values.length;
            const stdDev = Math.sqrt(values.map(x => Math.pow(x - mean, 2)).reduce((a, b) => a + b) / values.length);
            
            boxData.push({ min, q1, median, q3, max });
            statsData.push({ label, mean, stdDev, count: values.length });
        }
        
        return { 
            stats: statsData,
            chart: {
                labels,
                datasets: [{
                    label: 'Distribution',
                    data: boxData.map(d => [d.q1, d.q3]),
                    backgroundColor: `rgba(139, 92, 246, 0.5)`,
                    borderColor: `rgba(139, 92, 246, 1)`,
                    borderWidth: 1,
                    barPercentage: 0.5,
                }]
            }
        };
    }, [numCol, catCol, data]);
    
    const contingencyData = useMemo(() => {
        if (!catCol1 || !catCol2) return null;
        const table = new Map<string, Map<string, number>>();
        const cat1Values = new Set<string>();
        const cat2Values = new Set<string>();

        data.forEach(row => {
            const val1 = String(row[catCol1] ?? 'N/A');
            const val2 = String(row[catCol2] ?? 'N/A');
            cat1Values.add(val1);
            cat2Values.add(val2);
            if (!table.has(val1)) table.set(val1, new Map());
            const subMap = table.get(val1)!;
            subMap.set(val2, (subMap.get(val2) || 0) + 1);
        });
        
        const sortedCat1 = Array.from(cat1Values).sort();
        const sortedCat2 = Array.from(cat2Values).sort();
        
        const rowTotals = sortedCat1.map(v1 => sortedCat2.reduce((sum, v2) => sum + (table.get(v1)?.get(v2) || 0), 0));
        const colTotals = sortedCat2.map((v2, j) => sortedCat1.reduce((sum, v1) => sum + (table.get(v1)?.get(v2) || 0), 0));
        const grandTotal = rowTotals.reduce((a,b) => a + b, 0);

        let chiSquare = 0;
        if (grandTotal > 0) {
            for (let i = 0; i < sortedCat1.length; i++) {
                for (let j = 0; j < sortedCat2.length; j++) {
                    const observed = table.get(sortedCat1[i])?.get(sortedCat2[j]) || 0;
                    const expected = (rowTotals[i] * colTotals[j]) / grandTotal;
                    if (expected > 0) chiSquare += Math.pow(observed - expected, 2) / expected;
                }
            }
        }
        const df = (sortedCat1.length - 1) * (sortedCat2.length - 1);
        
        const CHART_COLORS = ['#8B5CF6', '#EC4899', '#22D3EE', '#FBBF24', '#34D399', '#A78BFA'];
        const chart = {
            labels: sortedCat1,
            datasets: sortedCat2.map((cat2Name, i) => ({
                label: cat2Name,
                data: sortedCat1.map(cat1Name => table.get(cat1Name)?.get(cat2Name) || 0),
                backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
            }))
        };
        
        return { table, sortedCat1, sortedCat2, chiSquare: { value: chiSquare, df }, chart };
    }, [catCol1, catCol2, data]);

    const handlePin = () => {
        if (mode === 'num_cat') {
            if (!boxPlotData) return;
            onPin({
                type: 'correlation_cat_numeric',
                sourceTab: 'correlation',
                title: `Analysis: ${numCol} vs ${catCol}`,
                config: { mode, numCol, catCol, boxPlotData }
            });
        } else { // cat_cat
            if (!contingencyData) return;
            onPin({
                type: 'correlation_cat_cat',
                sourceTab: 'correlation',
                title: `Crosstab: ${catCol1} vs ${catCol2}`,
                config: { mode, catCol1, catCol2, contingencyData }
            });
        }
    };

    const renderChart = () => {
      const options = { 
        maintainAspectRatio: false, 
        responsive: true,
        scales: {
            x: {
                stacked: mode === 'cat_cat',
                ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
            },
            y: {
                stacked: mode === 'cat_cat',
                ticks: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' },
                grid: { color: theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)' }
            },
        },
        plugins: { 
            legend: { 
                labels: { color: theme === 'dark' ? '#9ca3af' : '#6B7280' } 
            } 
        },
        indexAxis: (mode === 'num_cat' ? 'y' : 'x') as 'x' | 'y'
      };
      if (mode === 'num_cat' && boxPlotData) {
        return <Bar data={boxPlotData.chart} options={options} />;
      }
      if (mode === 'cat_cat' && contingencyData) {
        return <Bar data={contingencyData.chart} options={options} />;
      }
      return <p className="text-center text-light-text-secondary dark:text-dark-text-secondary pt-8">Select columns to analyze.</p>;
    };

    return (
      <>
        <Card className="relative">
            <button onClick={handlePin} disabled={mode === 'num_cat' ? !boxPlotData : !contingencyData} className="absolute top-5 right-5 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary disabled:opacity-50" title="Pin to Journal"><PinIcon className="w-5 h-5"/></button>
            <div className="flex justify-between items-center mb-4">
                <h4 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Categorical Relationship Analysis</h4>
                <div className="flex items-center space-x-1 bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-lg p-1">
                    <button onClick={() => setMode('num_cat')} className={`px-3 py-1 text-sm rounded-md ${mode === 'num_cat' ? 'bg-brand-purple text-white' : 'text-light-text-secondary dark:text-dark-text-secondary'}`}>Numeric vs. Categorical</button>
                    <button onClick={() => setMode('cat_cat')} className={`px-3 py-1 text-sm rounded-md ${mode === 'cat_cat' ? 'bg-brand-purple text-white' : 'text-light-text-secondary dark:text-dark-text-secondary'}`}>Categorical vs. Categorical</button>
                </div>
            </div>

            {mode === 'num_cat' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <ControlSelect label="Numeric Column" value={numCol} onChange={setNumCol} options={numericColumns} />
                        <ControlSelect label="Categorical Column" value={catCol} onChange={setCatCol} options={categoricalColumns} />
                    </div>
                    {boxPlotData ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="h-[300px] relative">
                                <button onClick={() => setIsFullScreen(true)} className="absolute top-1 right-1 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Expand chart"><ExpandIcon className="w-5 h-5"/></button>
                                {renderChart()}
                            </div>
                            <div>
                                <h5 className="font-semibold mb-2">Summary Statistics</h5>
                                <table className="w-full text-sm">
                                    <thead><tr className="border-b border-light-border dark:border-dark-border">
                                        <th className="text-left p-2">Category</th><th className="text-right p-2">Mean</th><th className="text-right p-2">Std. Dev.</th><th className="text-right p-2">Count</th>
                                    </tr></thead>
                                    <tbody>{boxPlotData.stats.map(s => (
                                        <tr key={s.label} className="border-b border-light-border dark:border-dark-border"><td className="p-2">{s.label}</td><td className="text-right p-2 font-mono">{s.mean.toFixed(2)}</td><td className="text-right p-2 font-mono">{s.stdDev.toFixed(2)}</td><td className="text-right p-2 font-mono">{s.count}</td></tr>
                                    ))}</tbody>
                                </table>
                            </div>
                        </div>
                    ) : <p className="text-center text-light-text-secondary dark:text-dark-text-secondary pt-8">Select columns to analyze.</p>}
                </div>
            )}

            {mode === 'cat_cat' && (
                 <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <ControlSelect label="Categorical Column 1" value={catCol1} onChange={setCatCol1} options={categoricalColumns} />
                        <ControlSelect label="Categorical Column 2" value={catCol2} onChange={setCatCol2} options={categoricalColumns} />
                    </div>
                    {contingencyData ? (
                        <>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                             <div>
                                <h5 className="font-semibold mb-2">Contingency Table (Crosstab)</h5>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead><tr className="border-b border-light-border dark:border-dark-border bg-light-bg-secondary dark:bg-dark-bg-secondary">
                                            <th className="p-2 text-left">{catCol1} / {catCol2}</th>
                                            {contingencyData.sortedCat2.map(c => <th key={c} className="p-2 text-right">{c}</th>)}
                                        </tr></thead>
                                        <tbody>{contingencyData.sortedCat1.map(c1 => (
                                            <tr key={c1} className="border-b border-light-border dark:border-dark-border">
                                                <td className="p-2 font-semibold text-light-text-primary dark:text-dark-text-primary">{c1}</td>
                                                {contingencyData.sortedCat2.map(c2 => <td key={c2} className="p-2 text-right font-mono">{contingencyData.table.get(c1)?.get(c2) || 0}</td>)}
                                            </tr>
                                        ))}</tbody>
                                    </table>
                                </div>
                                <div className="mt-4 bg-light-bg-secondary dark:bg-dark-bg-secondary p-3 rounded-lg">
                                    <h5 className="text-sm font-semibold">Chi-Square Test</h5>
                                    <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">A larger value suggests a stronger relationship between the variables.</p>
                                    <p className="font-mono text-lg text-brand-purple mt-1">
                                        X² = {contingencyData.chiSquare.value.toFixed(2)} (df: {contingencyData.chiSquare.df})
                                    </p>
                                </div>
                            </div>
                            <div className="h-[300px] relative">
                                <button onClick={() => setIsFullScreen(true)} className="absolute top-1 right-1 z-10 p-2 text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors rounded-full hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary" title="Expand chart"><ExpandIcon className="w-5 h-5"/></button>
                                {renderChart()}
                            </div>
                         </div>
                        </>
                    ) : <p className="text-center text-light-text-secondary dark:text-dark-text-secondary pt-8">Select two distinct columns to analyze.</p>}
                </div>
            )}
        </Card>
        {isFullScreen && (
            <div className="fixed inset-0 bg-light-bg/80 dark:bg-dark-bg/80 backdrop-blur-sm z-50 flex flex-col p-8 animate-fade-in" onClick={() => setIsFullScreen(false)}>
                <div className="w-full h-full bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg flex flex-col" onClick={e => e.stopPropagation()}>
                    <div className="p-4 border-b border-light-border dark:border-dark-border flex justify-between items-center flex-shrink-0">
                        <h3 className="text-lg font-semibold text-light-text-primary dark:text-dark-text-primary">Categorical Analysis</h3>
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
      </>
    );
};

interface CorrelationExplorerProps {
    project: Project;
    dataset: Dataset | null;
    version: Version | null;
    onUpdateEntries: (entries: JournalEntry[]) => void;
}

const CorrelationExplorer: React.FC<CorrelationExplorerProps> = ({ project, dataset, version, onUpdateEntries }) => {
    const [loadedData, setLoadedData] = useState<LoadedVersionData | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'matrix' | 'scatter' | 'categorical'>('matrix');

    const [isPinModalOpen, setIsPinModalOpen] = useState(false);
    const [visualToPin, setVisualToPin] = useState<VisualConfig | null>(null);

    useEffect(() => {
        const loadVersionData = async () => {
            if (!dataset || !version) {
                setLoadedData(null);
                setActiveTab('matrix');
                return;
            }

            setIsLoading(true);
            setError(null);
            setLoadedData(null);
            setActiveTab('matrix');
            
            try {
                const csvContent = await fs.readFile(version.path);
                const file = new File([csvContent], dataset.filename, { type: "text/csv" });
                const { profile, dataset: data, headers, rowCount } = await profileCsv(file);
                setLoadedData({ profile, data, headers, rowCount });
            } catch (err) {
                setError("Could not load or process dataset version.");
            } finally {
                setIsLoading(false);
            }
        };
        loadVersionData();
    }, [version, dataset]);

    const { numericColumns, categoricalColumns } = useMemo(() => {
        if (!loadedData) return { numericColumns: [], categoricalColumns: [] };
        const numCols = loadedData.profile.filter(p => p.type === 'numeric').map(p => p.name);
        const catCols = loadedData.profile.filter(p => ['categorical', 'date'].includes(p.type)).map(p => p.name);
        return { numericColumns: numCols, categoricalColumns: catCols };
    }, [loadedData]);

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
                tags: ['visualization', 'correlation'],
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

    const renderRightPane = () => {
        if (!dataset) {
            return ( <div className="flex items-center justify-center h-full text-center"><div>
                <CorrelationIcon className="w-16 h-16 text-brand-purple mx-auto mb-6" />
                <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">Select a Dataset</h3>
                <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Choose a dataset to explore correlations.</p>
            </div></div>);
        }
        if (isLoading) return <div className="flex items-center justify-center h-full"><SpinnerIcon className="w-10 h-10" /></div>;
        if (error) return <div className="flex items-center justify-center h-full text-red-400 p-8 bg-light-card-secondary dark:bg-dark-card-secondary rounded-lg">{error}</div>;
        if (!loadedData) return null;

        return (
            <div className="animate-fade-in flex flex-col h-full">
                <div className="flex-shrink-0 border-b border-light-border dark:border-dark-border px-4 pt-4">
                    <div className="flex items-center space-x-1 bg-light-card dark:bg-dark-card rounded-t-lg p-1 max-w-max">
                        <TabButton label="Correlation Matrix" isActive={activeTab === 'matrix'} onClick={() => setActiveTab('matrix')} />
                        <TabButton label="Scatter Plot" isActive={activeTab === 'scatter'} onClick={() => setActiveTab('scatter')} />
                        <TabButton label="Categorical Analysis" isActive={activeTab === 'categorical'} onClick={() => setActiveTab('categorical')} />
                    </div>
                </div>
                <div className="flex-grow p-4 overflow-y-auto bg-light-card dark:bg-dark-card rounded-b-lg">
                    {activeTab === 'matrix' && <NumericCorrelationMatrix numericColumns={numericColumns} data={loadedData.data} onPin={handleOpenPinModal} />}
                    {activeTab === 'scatter' && <ScatterPlotExplorer numericColumns={numericColumns} categoricalColumns={categoricalColumns} data={loadedData.data} onPin={handleOpenPinModal} />}
                    {activeTab === 'categorical' && <CategoricalAnalysis numericColumns={numericColumns} categoricalColumns={categoricalColumns} data={loadedData.data} onPin={handleOpenPinModal} />}
                </div>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full">
            <main className="flex-1 flex flex-col">
                {renderRightPane()}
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

const TabButton: React.FC<{ label: string; isActive: boolean; onClick: () => void; }> = ({ label, isActive, onClick }) => (
    <button onClick={onClick} className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${
        isActive ? 'bg-brand-purple text-white' : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary'
    }`}>
        {label}
    </button>
);


export default CorrelationExplorer;
