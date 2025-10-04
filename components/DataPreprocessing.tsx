import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Project, Dataset, Version, ColumnProfile, Collection, Transformation } from '../types';
import Card from './Card';
import { fs } from '../lib/file-system';
import { profileCsv } from '../lib/api';
import Papa from 'papaparse';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { ToolsIcon } from './icons/ToolsIcon';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './Table';
import Pagination from './Pagination';
import SaveVersionModal from './SaveVersionModal';

interface DataPreprocessingProps {
    project: Project;
    dataset: Dataset | null;
    version: Version | null;
    onSaveNewVersion: (datasetId: string, versionName: string, csvData: string, newHeaders: string[], newRowCount: number, history: Transformation[]) => void;
}

interface LoadedData {
    data: Record<string, any>[];
    headers: string[];
    profile: ColumnProfile[];
}

const getIconForTransformType = (type: string) => {
    switch (type) {
        case 'remove_duplicates': return '🧼';
        case 'missing_values': return '✨';
        case 'outlier': return '🎯';
        case 'drop_column': return '🗑️';
        case 'rename_column': return '✏️';
        case 'custom_formula': return '➗';
        case 'binning': return '📊';
        case 'encoding': return '🏷️';
        case 'text_clean': return '🧹';
        case 'date_transform': return '📅';
        case 'join': return '🔗';
        default: return '⚙️';
    }
};

const HistoryView: React.FC<{ dataset: Dataset }> = ({ dataset }) => {
    const [filterVersionId, setFilterVersionId] = useState<string>('all');

    const versionsToShow = useMemo(() => {
        const sortedVersions = [...dataset.versions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        if (filterVersionId === 'all') {
            return sortedVersions;
        }
        return sortedVersions.filter(v => v.id === filterVersionId);
    }, [dataset.versions, filterVersionId]);
    
    return (
        <div className="p-6 h-full flex flex-col">
            <div className="flex justify-between items-center mb-6 flex-shrink-0">
                <h3 className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary">Version & Transformation History</h3>
                <div className="w-64">
                    <label className="text-sm text-light-text-secondary dark:text-dark-text-secondary mr-2">Filter by version:</label>
                    <select 
                        value={filterVersionId} 
                        onChange={e => setFilterVersionId(e.target.value)}
                        className="bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary"
                    >
                        <option value="all">All Versions</option>
                        {dataset.versions.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                </div>
            </div>
            <div className="flex-grow overflow-y-auto pr-4">
                {versionsToShow.length > 0 ? (
                    <div className="relative pl-6 border-l-2 border-light-border dark:border-dark-border">
                        {versionsToShow.map((version, index) => (
                            <div key={version.id} className={`mb-10 relative ${index === versionsToShow.length - 1 ? 'pb-1' : ''}`}>
                                <div className="absolute -left-[13px] top-1 w-6 h-6 bg-brand-purple rounded-full border-4 border-light-card dark:border-dark-card flex items-center justify-center">
                                  <div className="w-2 h-2 bg-purple-200 rounded-full"></div>
                                </div>
                                <div className="ml-8">
                                    <p className="font-bold text-lg text-light-text-primary dark:text-dark-text-primary">{version.name}</p>
                                    <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary mb-4">{new Date(version.createdAt).toLocaleString()}</p>
                                    
                                    <div className="space-y-2">
                                        {(version.transformations && version.transformations.length > 0) ? (
                                            version.transformations.map(t => (
                                                <div key={t.id} className="flex items-start space-x-3 text-sm p-3 bg-light-bg-secondary dark:bg-dark-bg-secondary/50 rounded-md border border-light-border dark:border-dark-border/50">
                                                    <span className="text-lg">{getIconForTransformType(t.type)}</span>
                                                    <p className="text-light-text-secondary dark:text-dark-text-secondary pt-0.5">{t.description}</p>
                                                </div>
                                            ))
                                        ) : (
                                            <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary italic p-3 bg-light-bg-secondary dark:bg-dark-bg-secondary/50 rounded-md">Initial version. No transformations applied.</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-16 text-light-text-secondary dark:text-dark-text-secondary">
                        <p>No versions match the current filter.</p>
                    </div>
                )}
            </div>
        </div>
    );
};


const ControlSelect: React.FC<{ label: string; value: any; onChange: (val: any) => void; options: (string | {label: string, value: string})[]; placeholder?: string; disabled?: boolean; }> = ({ label, value, onChange, options, placeholder, disabled }) => (
    <div>
        <label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">{label}</label>
        <select value={value || ''} onChange={(e) => onChange(e.target.value || null)} disabled={disabled}
            className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary focus:ring-brand-purple focus:border-brand-purple h-10 disabled:opacity-50">
            <option value="">{placeholder || 'Select...'}</option>
            {options.map(opt => {
                 const val = typeof opt === 'string' ? opt : opt.value;
                 const lab = typeof opt === 'string' ? opt : opt.label;
                 return <option key={val} value={val} className="capitalize">{lab}</option>
            })}
        </select>
    </div>
);


const DataPreprocessing: React.FC<DataPreprocessingProps> = ({ project, dataset, version, onSaveNewVersion }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    const [originalData, setOriginalData] = useState<LoadedData | null>(null);
    const [transformedData, setTransformedData] = useState<Record<string, any>[]>([]);
    const [transformedHeaders, setTransformedHeaders] = useState<string[]>([]);
    
    const [history, setHistory] = useState<Transformation[]>([]);
    const [activeSubTab, setActiveSubTab] = useState<'clean' | 'manage' | 'transform' | 'combine' | 'history'>('clean');
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

    // --- State for Controls ---
    const [missingValueColumn, setMissingValueColumn] = useState<string>('');
    const [missingValueStrategy, setMissingValueStrategy] = useState<'drop_row' | 'fill_mean' | 'fill_median' | 'fill_constant'>('drop_row');
    const [fillConstant, setFillConstant] = useState<string>('');
    const [columnToDrop, setColumnToDrop] = useState<string>('');
    const [columnToRename, setColumnToRename] = useState<string>('');
    const [newColumnName, setNewColumnName] = useState<string>('');
    const [binningColumn, setBinningColumn] = useState<string>('');
    const [binCount, setBinCount] = useState<number>(5);
    const [encodingColumn, setEncodingColumn] = useState<string>('');
    const [encodingStrategy, setEncodingStrategy] = useState<'one_hot' | 'label'>('one_hot');
    const [textCleanColumn, setTextCleanColumn] = useState<string>('');
    const [textCleanOptions, setTextCleanOptions] = useState({ lowercase: true, removeSpecial: false, stripWhitespace: true });
    const [dateTransformColumn, setDateTransformColumn] = useState<string>('');
    const [datePart, setDatePart] = useState<'year' | 'month' | 'weekday'>('year');

    // New Advanced Tools State
    const [outlierColumn, setOutlierColumn] = useState<string>('');
    const [outlierLower, setOutlierLower] = useState<string>('');
    const [outlierUpper, setOutlierUpper] = useState<string>('');
    const [formula, setFormula] = useState<string>('([col_A] + [col_B]) / 2');
    const [formulaNewColName, setFormulaNewColName] = useState<string>('new_calculated_col');
    const [joinTargetDatasetId, setJoinTargetDatasetId] = useState<string>('');
    const [joinTargetVersionId, setJoinTargetVersionId] = useState<string>('');
    const [joinKeyCurrent, setJoinKeyCurrent] = useState<string>('');
    const [joinKeyTarget, setJoinKeyTarget] = useState<string>('');
    const [joinType, setJoinType] = useState<'inner' | 'left'>('inner');

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 50;
    const paginatedData = useMemo(() => {
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        const end = start + ITEMS_PER_PAGE;
        return transformedData.slice(start, end);
    }, [transformedData, currentPage]);


    // Data Loading
    useEffect(() => {
        const loadVersionData = async () => {
            if (!dataset || !version) {
                setOriginalData(null);
                setTransformedData([]);
                setTransformedHeaders([]);
                setHistory([]);
                return;
            };

            setIsLoading(true);
            setError(null);
            setHistory([]);

            try {
                if (!version) throw new Error("Version not found");
                
                const csvContent = await fs.readFile(version.path);
                const file = new File([csvContent], dataset.filename, { type: 'text/csv' });
                const { profile, dataset: data, headers } = await profileCsv(file);

                setOriginalData({ data, headers, profile });
                setTransformedData(data);
                setTransformedHeaders(headers);
            } catch (err: any) {
                setError("Could not load or process data. " + err.message);
                setOriginalData(null);
                setTransformedData([]);
            } finally {
                setIsLoading(false);
            }
        };

        loadVersionData();
    }, [dataset, version]);

    const applyTransformation = useCallback((type: string, description: string, params: Record<string, any>, transformFn: (data: Record<string, any>[]) => Record<string, any>[]) => {
        const newData = transformFn([...transformedData]);
        setTransformedData(newData);
        setHistory(prev => [...prev, { id: `hist-${Date.now()}`, type, description, params }]);
        setCurrentPage(1);
    }, [transformedData]);
    
    const handleSave = (versionName: string) => {
        if (!dataset) return;
        const csv = Papa.unparse(transformedData, { header: true });
        onSaveNewVersion(dataset.id, versionName, csv, transformedHeaders, transformedData.length, history);
        setIsSaveModalOpen(false);
    };

    // --- Transformation Handlers ---
    const handleMissingValues = useCallback(() => {
        const isAllCols = !missingValueColumn;
        const description = `Handled missing values in ${isAllCols ? 'all columns' : `'${missingValueColumn}'`} with strategy: ${missingValueStrategy}`;
        const params = { missingValueColumn, missingValueStrategy, fillConstant };

        applyTransformation('missing_values', description, params, data => {
            if (missingValueStrategy === 'drop_row') {
                return data.filter(row => {
                    const targetCols = isAllCols ? transformedHeaders : [missingValueColumn];
                    return targetCols.every(col => row[col] !== null && row[col] !== undefined && row[col] !== '');
                });
            }
            
            const fillValues: Record<string, any> = {};
            const targetCols = isAllCols ? transformedHeaders : [missingValueColumn];
            if (missingValueStrategy === 'fill_mean' || missingValueStrategy === 'fill_median') {
                for (const col of targetCols) {
                    const profile = originalData?.profile.find(p => p.name === col);
                    if (profile?.type !== 'numeric') continue;

                    const numericValues = data.map(r => parseFloat(r[col])).filter(v => !isNaN(v));
                    if (numericValues.length > 0) {
                        if (missingValueStrategy === 'fill_mean') {
                            fillValues[col] = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
                        } else { // median
                            numericValues.sort((a, b) => a - b);
                            const mid = Math.floor(numericValues.length / 2);
                            fillValues[col] = numericValues.length % 2 !== 0 ? numericValues[mid] : (numericValues[mid - 1] + numericValues[mid]) / 2;
                        }
                    }
                }
            }
            
            return data.map(row => {
                const newRow = { ...row };
                for (const col of targetCols) {
                    if (newRow[col] === null || newRow[col] === undefined || newRow[col] === '') {
                        if (missingValueStrategy === 'fill_constant') {
                            newRow[col] = fillConstant;
                        } else if (fillValues[col] !== undefined) {
                            newRow[col] = fillValues[col];
                        }
                    }
                }
                return newRow;
            });
        });
    }, [missingValueColumn, missingValueStrategy, fillConstant, applyTransformation, transformedHeaders, originalData]);

    const handleOutlier = () => {
        if (!outlierColumn) return;
        const lower = parseFloat(outlierLower);
        const upper = parseFloat(outlierUpper);
        const description = `Handled outliers in '${outlierColumn}' (Floor: ${isNaN(lower) ? 'N/A' : lower}, Cap: ${isNaN(upper) ? 'N/A' : upper})`;
        const params = { outlierColumn, lower: outlierLower, upper: outlierUpper };
        
        applyTransformation('outlier', description, params, data => data.map(row => {
            const newRow = {...row};
            let val = parseFloat(newRow[outlierColumn]);
            if (!isNaN(val)) {
                if (!isNaN(lower) && val < lower) val = lower;
                if (!isNaN(upper) && val > upper) val = upper;
                newRow[outlierColumn] = val;
            }
            return newRow;
        }));
    };
    
    const handleCustomFormula = () => {
        if (!formula || !formulaNewColName || transformedHeaders.includes(formulaNewColName)) {
            setError('Invalid new column name or formula.');
            return;
        }
        setError(null);
        
        let expression = formula;
        const columnRegex = /\[(.*?)\]/g;
        let match;
        while((match = columnRegex.exec(formula)) !== null) {
            const colName = match[1];
            if (!transformedHeaders.includes(colName)) {
                setError(`Formula error: Column '[${colName}]' not found.`);
                return;
            }
            expression = expression.replace(match[0], `row['${colName}']`);
        }

        try {
            const calculator = new Function('row', `try { return ${expression}; } catch(e) { return null; }`);
            const description = `Created column '${formulaNewColName}' with formula: ${formula}`;
            const params = { formula, formulaNewColName };
            
            applyTransformation('custom_formula', description, params, data => {
                const newData = data.map(row => {
                    const result = calculator(row);
                    return { ...row, [formulaNewColName]: result };
                });
                setTransformedHeaders(prev => [...prev, formulaNewColName]);
                return newData;
            });
        } catch (e: any) {
            setError(`Formula evaluation error: ${e.message}`);
        }
    };
    
    const handleJoin = async () => {
        if (!joinTargetDatasetId || !joinTargetVersionId || !joinKeyCurrent || !joinKeyTarget) return;

        setIsLoading(true);
        setError(null);

        try {
            const targetDataset = project.collections.flatMap(c => c.datasets).find(d => d.id === joinTargetDatasetId);
            const targetVersion = targetDataset?.versions.find(v => v.id === joinTargetVersionId);
            if (!targetDataset || !targetVersion) throw new Error("Target dataset/version not found.");

            const csvContent = await fs.readFile(targetVersion.path);
            const parseResult = Papa.parse(csvContent, { header: true, skipEmptyLines: true });
            const targetData = parseResult.data as Record<string, any>[];
            const description = `Joined with ${targetDataset.filename} on ${joinKeyCurrent}=${joinKeyTarget} (Type: ${joinType})`;
            const params = { joinTargetDatasetId, joinTargetVersionId, joinKeyCurrent, joinKeyTarget, joinType };

            const targetMap = new Map<any, Record<string, any>>();
            for (const row of targetData) { targetMap.set(row[joinKeyTarget], row); }
            
            let joinedData: Record<string, any>[] = [];
            const newHeaders = new Set(transformedHeaders);
            const targetHeaders = parseResult.meta.fields || [];
            const renamedTargetHeaders: Record<string, string> = {};
            targetHeaders.forEach(h => {
                let newHeader = h;
                if (h !== joinKeyTarget && newHeaders.has(h)) { newHeader = `${h}_right`; }
                renamedTargetHeaders[h] = newHeader;
                if (h !== joinKeyTarget) newHeaders.add(newHeader);
            });

            if (joinType === 'inner') {
                for (const currentRow of transformedData) {
                    const key = currentRow[joinKeyCurrent];
                    if (targetMap.has(key)) {
                        const targetRow = targetMap.get(key)!;
                        const newRow = {...currentRow};
                        for (const h in targetRow) { if (h !== joinKeyTarget) newRow[renamedTargetHeaders[h]] = targetRow[h]; }
                        joinedData.push(newRow);
                    }
                }
            } else { // left join
                for (const currentRow of transformedData) {
                    const key = currentRow[joinKeyCurrent];
                    const newRow = {...currentRow};
                    if (targetMap.has(key)) {
                        const targetRow = targetMap.get(key)!;
                         for (const h in targetRow) { if (h !== joinKeyTarget) newRow[renamedTargetHeaders[h]] = targetRow[h]; }
                    } else { 
                        for (const h of targetHeaders) { if (h !== joinKeyTarget) newRow[renamedTargetHeaders[h]] = null; }
                    }
                    joinedData.push(newRow);
                }
            }
            
            setTransformedData(joinedData);
            setTransformedHeaders(Array.from(newHeaders));
            setHistory([{ id: `hist-${Date.now()}`, type: 'join', description, params }]); // Reset history after join
            setCurrentPage(1);

        } catch (e: any) {
            setError(`Join failed: ${e.message}`);
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleBinning = useCallback(() => {
        if (!binningColumn) return;
        const description = `Binned '${binningColumn}' into ${binCount} bins`;
        const params = { binningColumn, binCount };

        applyTransformation('binning', description, params, data => {
            const numericValues = data.map(r => parseFloat(r[binningColumn])).filter(v => !isNaN(v));
            if (numericValues.length === 0) return data;

            const min = Math.min(...numericValues);
            const max = Math.max(...numericValues);
            if (min === max) return data;

            const binWidth = (max - min) / binCount;
            const newColName = `${binningColumn}_binned`;

            const newData = data.map(row => {
                const val = parseFloat(row[binningColumn]);
                if (isNaN(val)) return { ...row, [newColName]: null };
                let binIndex = Math.floor((val - min) / binWidth);
                if (val === max) binIndex = binCount - 1; 
                const binStart = min + binIndex * binWidth;
                const binEnd = binStart + binWidth;
                return { ...row, [newColName]: `${binStart.toFixed(2)}-${binEnd.toFixed(2)}` };
            });

            if (!transformedHeaders.includes(newColName)) { setTransformedHeaders(prev => [...prev, newColName]); }
            return newData;
        });
    }, [binningColumn, binCount, applyTransformation, transformedHeaders]);

    const handleEncoding = useCallback(() => {
        if (!encodingColumn) return;
        const description = `Applied ${encodingStrategy} encoding to '${encodingColumn}'`;
        const params = { encodingColumn, encodingStrategy };

        applyTransformation('encoding', description, params, data => {
            if (encodingStrategy === 'label') {
                const newColName = `${encodingColumn}_label`;
                const uniqueValues = Array.from(new Set(data.map(r => r[encodingColumn])));
                const valueMap = new Map(uniqueValues.map((val, i) => [val, i]));

                const newData = data.map(row => ({ ...row, [newColName]: valueMap.get(row[encodingColumn]) }));
                if (!transformedHeaders.includes(newColName)) { setTransformedHeaders(prev => [...prev, newColName]); }
                return newData;

            } else { // one_hot
                const uniqueValues = Array.from(new Set(data.map(r => r[encodingColumn])));
                if (uniqueValues.length > 10) { setError("One-hot encoding is limited to columns with 10 or fewer unique categories for performance."); return data; }

                const newHeaders = uniqueValues.map(val => `${encodingColumn}_${val}`);
                const newData = data.map(row => {
                    const newRow = { ...row };
                    for (const val of uniqueValues) { newRow[`${encodingColumn}_${val}`] = row[encodingColumn] === val ? 1 : 0; }
                    return newRow;
                });

                const updatedHeaders = [...transformedHeaders];
                newHeaders.forEach(h => { if (!updatedHeaders.includes(h)) updatedHeaders.push(h); });
                setTransformedHeaders(updatedHeaders);
                return newData;
            }
        });
    }, [encodingColumn, encodingStrategy, applyTransformation, transformedHeaders]);

    const handleTextCleaning = useCallback(() => {
        if (!textCleanColumn) return;
        const ops = Object.entries(textCleanOptions).filter(([,v]) => v).map(([k]) => k).join(', ');
        const description = `Cleaned text in '${textCleanColumn}' (${ops})`;
        const params = { textCleanColumn, textCleanOptions };
        
        applyTransformation('text_clean', description, params, data => data.map(row => {
            const newRow = { ...row };
            let text = newRow[textCleanColumn];
            if (typeof text === 'string') {
                if (textCleanOptions.lowercase) text = text.toLowerCase();
                if (textCleanOptions.stripWhitespace) text = text.trim();
                if (textCleanOptions.removeSpecial) text = text.replace(/[^a-zA-Z0-9\s]/g, '');
                newRow[textCleanColumn] = text;
            }
            return newRow;
        }));
    }, [textCleanColumn, textCleanOptions, applyTransformation]);

    const handleDateTransform = useCallback(() => {
        if (!dateTransformColumn) return;
        const newColName = `${dateTransformColumn}_${datePart}`;
        const description = `Extracted '${datePart}' from '${dateTransformColumn}' into '${newColName}'`;
        const params = { dateTransformColumn, datePart };
        
        applyTransformation('date_transform', description, params, data => {
            const newData = data.map(row => {
                const newRow = { ...row };
                const dateVal = newRow[dateTransformColumn];
                try {
                    const date = new Date(dateVal);
                    if (isNaN(date.getTime())) { newRow[newColName] = null; return newRow; }
                    if (datePart === 'year') newRow[newColName] = date.getFullYear();
                    else if (datePart === 'month') newRow[newColName] = date.getMonth() + 1;
                    else if (datePart === 'weekday') newRow[newColName] = date.toLocaleString('en-us', { weekday: 'long' });
                } catch (e) { newRow[newColName] = null; }
                return newRow;
            });
            if (!transformedHeaders.includes(newColName)) { setTransformedHeaders(prev => [...prev, newColName]); }
            return newData;
        });
    }, [dateTransformColumn, datePart, applyTransformation, transformedHeaders]);

    const allDatasetsInProject = useMemo(() => project.collections.flatMap(c => c.datasets), [project.collections]);
    const targetVersions = useMemo(() => {
        const targetDataset = allDatasetsInProject.find(d => d.id === joinTargetDatasetId);
        return targetDataset ? targetDataset.versions : [];
    }, [joinTargetDatasetId, allDatasetsInProject]);

    const renderControls = () => {
        const columnOptions = transformedHeaders;
        const numericColumnOptions = originalData?.profile.filter(p => p.type === 'numeric').map(p => p.name) || [];
        const categoricalColumnOptions = originalData?.profile.filter(p => p.type === 'categorical').map(p => p.name) || [];
        const textColumnOptions = originalData?.profile.filter(p => p.type === 'text').map(p => p.name) || [];
        const dateColumnOptions = originalData?.profile.filter(p => p.type === 'date').map(p => p.name) || [];

        switch(activeSubTab) {
            case 'clean': return (
                <div className="space-y-6">
                    <Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Remove Duplicates</h4><p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-3">Remove all rows that are exact duplicates of another row.</p><button onClick={() => applyTransformation('remove_duplicates', 'Removed duplicate rows', {}, (data) => {const seen = new Set(); return data.filter(row => {const s = JSON.stringify(row); if (seen.has(s)) return false; seen.add(s); return true;});})} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md">Apply</button></Card>
                    <Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Handle Missing Values</h4><ControlSelect label="Target Column" value={missingValueColumn} onChange={setMissingValueColumn} options={columnOptions} placeholder="All Columns"/><div className="mt-2"><label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mb-1">Strategy</label><select value={missingValueStrategy} onChange={e => setMissingValueStrategy(e.target.value as any)} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary"><option value="drop_row">Drop rows</option><option value="fill_mean">Fill with Mean</option><option value="fill_median">Fill with Median</option><option value="fill_constant">Fill with Constant</option></select></div>{missingValueStrategy === 'fill_constant' && <input type="text" value={fillConstant} onChange={e => setFillConstant(e.target.value)} placeholder="Constant value" className="mt-2 w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary"/>}<button onClick={handleMissingValues} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3">Apply</button></Card>
                    <Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Outlier Handling</h4><ControlSelect label="Column" value={outlierColumn} onChange={setOutlierColumn} options={numericColumnOptions} /><div className="grid grid-cols-2 gap-2 mt-2"><input type="number" value={outlierLower} onChange={e => setOutlierLower(e.target.value)} placeholder="Lower bound (floor)" className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" /><input type="number" value={outlierUpper} onChange={e => setOutlierUpper(e.target.value)} placeholder="Upper bound (cap)" className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" /></div><button onClick={handleOutlier} disabled={!outlierColumn || (!outlierLower && !outlierUpper)} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3">Apply</button></Card>
                </div>
            );
            case 'manage': return (
                <div className="space-y-6"><Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Drop Column</h4><ControlSelect label="Column to Drop" value={columnToDrop} onChange={setColumnToDrop} options={columnOptions} /><button onClick={() => {if(!columnToDrop) return; applyTransformation('drop_column', `Dropped column: ${columnToDrop}`, {columnToDrop}, (data) => {return data.map(row => {const newRow = {...row}; delete newRow[columnToDrop]; return newRow;});}); setTransformedHeaders(prev => prev.filter(h => h !== columnToDrop)); setColumnToDrop('');}} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3" disabled={!columnToDrop}>Apply</button></Card><Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Rename Column</h4><ControlSelect label="Column to Rename" value={columnToRename} onChange={setColumnToRename} options={columnOptions} /><input type="text" value={newColumnName} onChange={e => setNewColumnName(e.target.value)} placeholder="New column name" className="mt-2 w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" disabled={!columnToRename} /><button onClick={() => {if(!columnToRename || !newColumnName || transformedHeaders.includes(newColumnName)) return; applyTransformation('rename_column', `Renamed '${columnToRename}' to '${newColumnName}'`, {columnToRename, newColumnName}, data => {return data.map(row => {const newRow: Record<string, any> = {}; for(const key in row) { if(key === columnToRename) {newRow[newColumnName] = row[key];} else {newRow[key] = row[key];}} return newRow;});}); setTransformedHeaders(prev => prev.map(h => h === columnToRename ? newColumnName : h)); setColumnToRename(''); setNewColumnName('');}} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3" disabled={!columnToRename || !newColumnName || transformedHeaders.includes(newColumnName)}>Apply</button></Card></div>
            );
            case 'transform': return (
                <div className="space-y-6"><Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Custom Formula</h4><input type="text" value={formulaNewColName} onChange={e => setFormulaNewColName(e.target.value)} placeholder="New column name" className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" /><textarea value={formula} onChange={e => setFormula(e.target.value)} rows={3} placeholder="e.g., [price] * [quantity]" className="mt-2 w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 font-mono text-sm" /><button onClick={handleCustomFormula} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3">Apply</button></Card><Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Binning (Numeric)</h4><ControlSelect label="Column to Bin" value={binningColumn} onChange={setBinningColumn} options={numericColumnOptions} /><label className="block text-sm font-medium text-light-text-secondary dark:text-dark-text-secondary mt-2 mb-1">Number of Bins</label><input type="number" min="2" max="20" value={binCount} onChange={e => setBinCount(Number(e.target.value))} className="w-full bg-light-bg-secondary dark:bg-dark-bg-secondary border border-light-border dark:border-dark-border rounded-md p-2 text-light-text-primary dark:text-dark-text-primary" /><button onClick={handleBinning} disabled={!binningColumn} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3">Apply</button></Card><Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Encode Categorical Values</h4><ControlSelect label="Column to Encode" value={encodingColumn} onChange={setEncodingColumn} options={categoricalColumnOptions} /><ControlSelect label="Strategy" value={encodingStrategy} onChange={setEncodingStrategy} options={['one_hot', 'label']} /><button onClick={handleEncoding} disabled={!encodingColumn} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3">Apply</button></Card><Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Text Cleaning</h4><ControlSelect label="Column to Clean" value={textCleanColumn} onChange={setTextCleanColumn} options={textColumnOptions} /><div className="mt-3 space-y-2"><label className="flex items-center text-sm"><input type="checkbox" checked={textCleanOptions.lowercase} onChange={e => setTextCleanOptions(p => ({...p, lowercase: e.target.checked}))} className="mr-2"/>Lowercase</label><label className="flex items-center text-sm"><input type="checkbox" checked={textCleanOptions.stripWhitespace} onChange={e => setTextCleanOptions(p => ({...p, stripWhitespace: e.target.checked}))} className="mr-2"/>Strip whitespace</label><label className="flex items-center text-sm"><input type="checkbox" checked={textCleanOptions.removeSpecial} onChange={e => setTextCleanOptions(p => ({...p, removeSpecial: e.target.checked}))} className="mr-2"/>Remove special chars</label></div><button onClick={handleTextCleaning} disabled={!textCleanColumn} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3">Apply</button></Card><Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Date Transformation</h4><ControlSelect label="Date Column" value={dateTransformColumn} onChange={setDateTransformColumn} options={dateColumnOptions} /><ControlSelect label="Extract" value={datePart} onChange={setDatePart} options={['year', 'month', 'weekday']} /><button onClick={handleDateTransform} disabled={!dateTransformColumn} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3">Apply</button></Card></div>
            );
            case 'combine': return (
                <div className="space-y-6"><Card><h4 className="font-semibold text-light-text-primary dark:text-dark-text-primary mb-2">Join/Merge Datasets</h4><p className="text-sm text-light-text-secondary dark:text-dark-text-secondary mb-3">This action will replace your current working data and reset the transformation history.</p><ControlSelect label="Dataset to Join With" value={joinTargetDatasetId} onChange={setJoinTargetDatasetId} options={allDatasetsInProject.filter(d => d.id !== dataset?.id).map(d => ({label: d.filename, value: d.id}))} /><ControlSelect label="Version" value={joinTargetVersionId} onChange={setJoinTargetVersionId} options={targetVersions.map(v => ({label: v.name, value: v.id}))} disabled={!joinTargetDatasetId} /><ControlSelect label="Current Dataset Key" value={joinKeyCurrent} onChange={setJoinKeyCurrent} options={columnOptions} /><ControlSelect label="Target Dataset Key" value={joinKeyTarget} onChange={setJoinKeyTarget} options={targetVersions.find(v=>v.id === joinTargetVersionId)?.headers || []} /><ControlSelect label="Join Type" value={joinType} onChange={setJoinType} options={['inner', 'left']} /><button onClick={handleJoin} className="w-full text-sm px-4 py-2 bg-light-bg-secondary dark:bg-dark-card-secondary hover:bg-light-border dark:hover:bg-dark-border rounded-md mt-3" disabled={!joinKeyCurrent || !joinKeyTarget}>Apply Join</button></Card></div>
            );
            case 'history': return null;
            default: return null;
        }
    };
    
    const renderRightPane = () => {
        if (!dataset) {
             return <div className="flex-grow flex items-center justify-center text-center"><ToolsIcon className="w-16 h-16 text-brand-purple mx-auto mb-6" /><h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">Select a Dataset</h3><p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Choose a dataset to begin preprocessing.</p></div>;
        }
        if (isLoading) return <div className="flex-grow flex items-center justify-center"><SpinnerIcon className="w-10 h-10" /></div>;
        if (error) return <div className="flex-grow flex items-center justify-center text-red-400 p-8 bg-light-card-secondary dark:bg-dark-card-secondary rounded-lg">{error}</div>;

        return (
            <div className="flex-grow flex flex-col min-h-0">
                <div className="p-4 border-b border-light-border dark:border-dark-border flex-shrink-0 flex justify-between items-center">
                    <div className="flex items-center space-x-1 bg-light-bg-secondary dark:bg-dark-bg-secondary rounded-lg p-1">
                        <SubTabButton label="Clean" isActive={activeSubTab === 'clean'} onClick={() => setActiveSubTab('clean')} />
                        <SubTabButton label="Manage" isActive={activeSubTab === 'manage'} onClick={() => setActiveSubTab('manage')} />
                        <SubTabButton label="Transform" isActive={activeSubTab === 'transform'} onClick={() => setActiveSubTab('transform')} />
                        <SubTabButton label="Combine" isActive={activeSubTab === 'combine'} onClick={() => setActiveSubTab('combine')} />
                        <SubTabButton label="History" isActive={activeSubTab === 'history'} onClick={() => setActiveSubTab('history')} />
                    </div>
                     <button onClick={() => setIsSaveModalOpen(true)} disabled={history.length === 0} className="px-4 py-2 bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-purple-dark disabled:opacity-50 disabled:cursor-not-allowed">Save as New Version</button>
                </div>
                {activeSubTab === 'history' ? (
                    <HistoryView dataset={dataset} />
                ) : (
                    <div className="flex-grow flex gap-6 p-4 overflow-hidden">
                        <div className="w-1/3 overflow-y-auto pr-2">{renderControls()}</div>
                        <div className="w-2/3 flex flex-col min-h-0">
                            <div className="flex-grow bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg overflow-hidden flex flex-col">
                                <Table>
                                    <TableHeader><TableRow>{transformedHeaders.map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
                                    <TableBody>{paginatedData.map((row, i) => (
                                        <TableRow key={i}>{transformedHeaders.map(h => <TableCell key={h}>{String(row[h])}</TableCell>)}</TableRow>
                                    ))}</TableBody>
                                </Table>
                                <Pagination currentPage={currentPage} totalItems={transformedData.length} itemsPerPage={ITEMS_PER_PAGE} onPageChange={setCurrentPage} />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full">
            <div className="flex-grow flex flex-col bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-lg overflow-hidden">
               {renderRightPane()}
            </div>
            {isSaveModalOpen && <SaveVersionModal onClose={() => setIsSaveModalOpen(false)} onSave={handleSave} />}
        </div>
    );
};

const SubTabButton: React.FC<{ label: string; isActive: boolean; onClick: () => void; }> = ({ label, isActive, onClick }) => (
    <button onClick={onClick} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${isActive ? 'bg-brand-purple text-white' : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-border dark:hover:bg-dark-border'}`}>
        {label}
    </button>
);

export default DataPreprocessing;