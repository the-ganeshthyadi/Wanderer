import { Project, Workflow, Version, Transformation, RFNode, RFEdge } from '../types';
import { fs as fileSystem } from './file-system';
import Papa from 'papaparse';

type SaveVersionFunc = (
    datasetId: string, 
    versionName: string, 
    csvData: string, 
    newHeaders: string[], 
    newRowCount: number,
    history: Transformation[]
) => Promise<{ updatedProject: Project; newVersion: Version } | null>;


async function applyTransformation(
    data: Record<string, any>[], 
    headers: string[], 
    node: RFNode,
    project: Project,
    fs: typeof fileSystem,
): Promise<{ newData: Record<string, any>[], newHeaders: string[] }> {
    let newData = [...data];
    let newHeaders = [...headers];
    const config = node.data.config || {};

    switch (node.data.type) {
        case 'remove_duplicates': {
            const seen = new Set();
            newData = data.filter(row => {
                const s = JSON.stringify(row);
                if (seen.has(s)) return false;
                seen.add(s);
                return true;
            });
            break;
        }
        case 'missing_values': {
            const strategy = config.strategy || 'drop_row';
            const column = config.column;
            const fillConstant = config.fillConstant || '';
            const targetCols = column ? [column] : headers;

            if (strategy === 'drop_row') {
                newData = data.filter(row => 
                    targetCols.every(col => row[col] !== null && row[col] !== undefined && row[col] !== '')
                );
            } else {
                const fillValues: Record<string, any> = {};
                 if (strategy === 'fill_mean' || strategy === 'fill_median') {
                    for (const col of targetCols) {
                        const numericValues = data.map(r => parseFloat(r[col])).filter(v => !isNaN(v));
                        if (numericValues.length > 0) {
                            if (strategy === 'fill_mean') {
                                fillValues[col] = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
                            } else { // median
                                numericValues.sort((a, b) => a - b);
                                const mid = Math.floor(numericValues.length / 2);
                                fillValues[col] = numericValues.length % 2 !== 0 ? numericValues[mid] : (numericValues[mid - 1] + numericValues[mid]) / 2;
                            }
                        }
                    }
                }
                newData = data.map(row => {
                    const newRow = { ...row };
                    for (const col of targetCols) {
                         if (newRow[col] === null || newRow[col] === undefined || newRow[col] === '') {
                             if (strategy === 'fill_constant') newRow[col] = fillConstant;
                             else if (fillValues[col] !== undefined) newRow[col] = fillValues[col];
                         }
                    }
                    return newRow;
                });
            }
            break;
        }
        case 'drop_column': {
            const columnsToDrop = config.columnsToDrop || [];
            if (columnsToDrop.length > 0) {
                newData = data.map(row => {
                    const newRow = { ...row };
                    columnsToDrop.forEach((col: string) => delete newRow[col]);
                    return newRow;
                });
                newHeaders = headers.filter(h => !columnsToDrop.includes(h));
            }
            break;
        }
        case 'rename_column': {
            const { columnToRename, newColumnName } = config;
            if (columnToRename && newColumnName && !headers.includes(newColumnName)) {
                newData = data.map(row => {
                    const newRow: Record<string, any> = {};
                    for(const key in row) {
                        if(key === columnToRename) { newRow[newColumnName] = row[key]; }
                        else { newRow[key] = row[key]; }
                    }
                    return newRow;
                });
                newHeaders = headers.map(h => h === columnToRename ? newColumnName : h);
            }
            break;
        }
        case 'outlier_handling': {
            const { outlierColumn, outlierLower, outlierUpper } = config;
            if (outlierColumn) {
                const lower = parseFloat(outlierLower);
                const upper = parseFloat(outlierUpper);
                newData = data.map(row => {
                    const newRow = {...row};
                    let val = parseFloat(newRow[outlierColumn]);
                    if (!isNaN(val)) {
                        if (!isNaN(lower) && val < lower) val = lower;
                        if (!isNaN(upper) && val > upper) val = upper;
                        newRow[outlierColumn] = val;
                    }
                    return newRow;
                });
            }
            break;
        }
        case 'custom_formula': {
            const { formula, formulaNewColName } = config;
            if (formula && formulaNewColName && !headers.includes(formulaNewColName)) {
                 let expression = formula;
                 const columnRegex = /\[(.*?)\]/g;
                 let match;
                 while((match = columnRegex.exec(formula)) !== null) {
                    expression = expression.replace(match[0], `row['${match[1]}']`);
                 }
                 const calculator = new Function('row', `try { return ${expression}; } catch(e) { return null; }`);
                 newData = data.map(row => ({ ...row, [formulaNewColName]: calculator(row) }));
                 newHeaders.push(formulaNewColName);
            }
            break;
        }
        case 'binning': {
            const { binningColumn, binCount } = config;
            if (binningColumn && binCount > 1) {
                const numericValues = data.map(r => parseFloat(r[binningColumn])).filter(v => !isNaN(v));
                if (numericValues.length > 0) {
                    const min = Math.min(...numericValues);
                    const max = Math.max(...numericValues);
                    const binWidth = (max - min) / binCount;
                    const newColName = `${binningColumn}_binned`;

                    newData = data.map(row => {
                        const val = parseFloat(row[binningColumn]);
                        if (isNaN(val)) return { ...row, [newColName]: null };
                        let binIndex = Math.floor((val - min) / binWidth);
                        if (val === max) binIndex = binCount - 1;
                        const binStart = min + binIndex * binWidth;
                        const binEnd = binStart + binWidth;
                        return { ...row, [newColName]: `${binStart.toFixed(2)}-${binEnd.toFixed(2)}` };
                    });
                    if (!newHeaders.includes(newColName)) newHeaders.push(newColName);
                }
            }
            break;
        }
        case 'encoding': {
            const { encodingColumn, encodingStrategy } = config;
            if (encodingColumn) {
                const uniqueValues = Array.from(new Set(data.map(r => r[encodingColumn])));
                if (encodingStrategy === 'label') {
                    const newColName = `${encodingColumn}_label`;
                    const valueMap = new Map(uniqueValues.map((val, i) => [val, i]));
                    newData = data.map(row => ({ ...row, [newColName]: valueMap.get(row[encodingColumn]) }));
                    if (!newHeaders.includes(newColName)) newHeaders.push(newColName);
                } else { // one_hot
                    if (uniqueValues.length > 50) throw new Error("One-hot encoding is limited to columns with 50 or fewer unique categories.");
                    const newCols = uniqueValues.map(val => `${encodingColumn}_${val}`);
                    newData = data.map(row => {
                        const newRow = { ...row };
                        for (const val of uniqueValues) { newRow[`${encodingColumn}_${val}`] = row[encodingColumn] === val ? 1 : 0; }
                        return newRow;
                    });
                    newCols.forEach(h => { if (!newHeaders.includes(h)) newHeaders.push(h); });
                }
            }
            break;
        }
        case 'text_cleaning': {
            const { textCleanColumn, textCleanOptions } = config;
            if (textCleanColumn && textCleanOptions) {
                newData = data.map(row => {
                    const newRow = { ...row };
                    let text = newRow[textCleanColumn];
                    if (typeof text === 'string') {
                        if (textCleanOptions.lowercase) text = text.toLowerCase();
                        if (textCleanOptions.stripWhitespace) text = text.trim();
                        if (textCleanOptions.removeSpecial) text = text.replace(/[^a-zA-Z0-9\s]/g, '');
                        newRow[textCleanColumn] = text;
                    }
                    return newRow;
                });
            }
            break;
        }
        case 'date_transform': {
            const { dateTransformColumn, datePart } = config;
            if (dateTransformColumn && datePart) {
                const newColName = `${dateTransformColumn}_${datePart}`;
                newData = data.map(row => {
                    const newRow = { ...row };
                    try {
                        const date = new Date(row[dateTransformColumn]);
                        if (datePart === 'year') newRow[newColName] = date.getFullYear();
                        else if (datePart === 'month') newRow[newColName] = date.getMonth() + 1;
                        else if (datePart === 'weekday') newRow[newColName] = date.toLocaleString('en-us', { weekday: 'long' });
                    } catch (e) { newRow[newColName] = null; }
                    return newRow;
                });
                if (!newHeaders.includes(newColName)) newHeaders.push(newColName);
            }
            break;
        }
        case 'join_datasets': {
            const { joinTargetDatasetId, joinTargetVersionId, joinKeyCurrent, joinKeyTarget, joinType } = config;
            if (!joinTargetDatasetId || !joinTargetVersionId || !joinKeyCurrent || !joinKeyTarget) break;
            
            const targetDataset = project.collections.flatMap(c => c.datasets).find(d => d.id === joinTargetDatasetId);
            const targetVersion = targetDataset?.versions.find(v => v.id === joinTargetVersionId);
            if (!targetDataset || !targetVersion) throw new Error("Join target dataset/version not found.");

            const csvContent = await fs.readFile(targetVersion.path);
            const parseResult = Papa.parse(csvContent, { header: true, skipEmptyLines: true });
            const targetData = parseResult.data as Record<string, any>[];
            const targetMap = new Map<any, Record<string, any>>();
            for (const row of targetData) { targetMap.set(row[joinKeyTarget], row); }

            let joinedData: Record<string, any>[] = [];
            const currentHeaders = new Set(headers);
            const targetHeaders = parseResult.meta.fields || [];
            const renamedTargetHeaders: Record<string, string> = {};

            targetHeaders.forEach(h => {
                let newHeader = h;
                if (h !== joinKeyTarget && currentHeaders.has(h)) { newHeader = `${h}_right`; }
                renamedTargetHeaders[h] = newHeader;
                if (h !== joinKeyTarget) currentHeaders.add(newHeader);
            });

            if (joinType === 'inner') {
                for (const currentRow of data) {
                    const key = currentRow[joinKeyCurrent];
                    if (targetMap.has(key)) {
                        const targetRow = targetMap.get(key)!;
                        const newRow = {...currentRow};
                        for (const h in targetRow) { if (h !== joinKeyTarget) newRow[renamedTargetHeaders[h]] = targetRow[h]; }
                        joinedData.push(newRow);
                    }
                }
            } else { // left join
                for (const currentRow of data) {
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
            newData = joinedData;
            newHeaders = Array.from(currentHeaders);
            break;
        }
    }
    return { newData, newHeaders };
}


export async function executeWorkflow(
    nodes: RFNode[], 
    edges: RFEdge[],
    project: Project,
    saveVersion: SaveVersionFunc,
    fs: typeof fileSystem
) {
    const inputNode = nodes.find(n => n.type === 'datasetInput');
    if (!inputNode) {
        throw new Error("Workflow must have one 'Load Dataset' input node.");
    }
    if (!inputNode.data.datasetId || !inputNode.data.versionId) {
        throw new Error("'Load Dataset' node is not configured. Please select a dataset and version.");
    }

    const executionOrder: RFNode[] = [];
    const edgeMap = new Map(edges.map(e => [e.source, e.target]));
    
    let currentNodeId: string | undefined = inputNode.id;
    while(currentNodeId) {
        const node = nodes.find(n => n.id === currentNodeId);
        if (node) {
            executionOrder.push(node);
        }
        currentNodeId = edgeMap.get(currentNodeId);
    }
    
    let currentDatasetId = inputNode.data.datasetId;
    let currentVersionId = inputNode.data.versionId;
    let currentProjectState = project;

    for (const node of executionOrder) {
        // Skip input node as it's just a starting point
        if (node.type === 'datasetInput') continue;
        
        // Find the dataset and version to operate on from the potentially updated project state
        const dataset = currentProjectState.collections.flatMap(c => c.datasets).find(d => d.id === currentDatasetId);
        const version = dataset?.versions.find(v => v.id === currentVersionId);
        if (!dataset || !version) throw new Error(`Could not find version data for step: ${node.data.label}`);

        // Load data
        const csvContent = await fs.readFile(version.path);
        const parsedResults = Papa.parse<Record<string, any>>(csvContent, { header: true, skipEmptyLines: true });
        
        // Apply transformation logic based on node type
        const { newData, newHeaders } = await applyTransformation(parsedResults.data, parsedResults.meta.fields || [], node, currentProjectState, fs);
        
        // Save as a new version
        const newVersionName = `${node.data.label} (Workflow)`;
        const transformation: Transformation = {
            id: `trans-${Date.now()}`,
            type: node.data.type,
            description: `Applied '${node.data.label}' via workflow.`,
            params: { ...node.data.config },
        };
        const newCsvData = Papa.unparse(newData, { header: true });
        
        const saveResult = await saveVersion(
            currentDatasetId,
            newVersionName,
            newCsvData,
            newHeaders,
            newData.length,
            [...(version.transformations || []), transformation]
        );
        
        if (!saveResult) {
            throw new Error(`Failed to save new version after step: ${node.data.label}`);
        }
        
        // Update pointers for the next iteration
        currentProjectState = saveResult.updatedProject;
        currentVersionId = saveResult.newVersion.id;
    }

    return { finalDatasetId: currentDatasetId, finalVersionId: currentVersionId };
}