import Papa from 'papaparse';
import { ColumnProfile, ColumnStats, DataQualityWarning } from '../types';

const isNumeric = (str: any): boolean => {
    if (typeof str === 'number') return true;
    if (typeof str !== 'string') return false;
    return !isNaN(str as any) && !isNaN(parseFloat(str));
};

// A list of common date and datetime format regexes, from more specific to more general.
const DATE_FORMAT_REGEXES = [
    /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2}))$/, // ISO 8601 full e.g., 2023-10-26T10:00:00Z
    /^(\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2})$/, // YYYY-MM-DD HH:MM:SS e.g., 2023-10-26 10:00:00
    /^(\d{4}\/\d{2}\/\d{2}\s\d{2}:\d{2}:\d{2})$/, // YYYY/MM/DD HH:MM:SS e.g., 2023/10/26 10:00:00
    /^(\d{4}-\d{2}-\d{2})$/, // YYYY-MM-DD
    /^(\d{1,2}\/\d{1,2}\/\d{4})$/, // MM/DD/YYYY or M/D/YYYY
    /^(\d{2}-[A-Za-z]{3}-\d{4})$/, // DD-Mon-YYYY e.g., 26-Oct-2023
];

// This function checks if a high percentage of sample values match one of the known date formats.
const isLikelyDateColumnByValue = (values: string[]): boolean => {
    const sampleSize = Math.min(values.length, 50);
    if (sampleSize < 10) return false; // Not enough data to be confident

    const sample = values.slice(0, sampleSize);
    
    for (const regex of DATE_FORMAT_REGEXES) {
        const matchCount = sample.filter(v => v && regex.test(v)).length;
        // If over 80% of the sample matches this format, we classify it as a date.
        if (matchCount / sampleSize > 0.8) {
            return true;
        }
    }
    
    // Fallback check using Date.parse for other less common formats.
    // This is less reliable but can catch other valid date strings.
    // We only check values that are not purely numeric to avoid misclassifying numbers like '2023'.
    const parseableCount = sample.filter(v => v && !/^\d+$/.test(v) && !isNaN(Date.parse(v))).length;
    if (parseableCount / sampleSize > 0.8) {
        return true;
    }

    return false;
};

// New function: Check header for date-related keywords
const headerSuggestsDate = (header: string): boolean => {
    const lowerHeader = header.toLowerCase();
    const keywords = ['date', 'time', 'day', 'month', 'year', 'timestamp', '_at', '_on'];
    return keywords.some(keyword => lowerHeader.includes(keyword));
};


const getColumnType = (header: string, values: any[]): 'numeric' | 'date' | 'categorical' | 'text' => {
    const nonNullValues = values.filter(v => v !== null && v !== undefined && v !== '');
    if (nonNullValues.length === 0) return 'text';

    // --- HEURISTIC 1: Check header name first as a strong hint ---
    if (headerSuggestsDate(header)) {
        // If header suggests a date, verify with values. We can be more lenient here.
        const sampleSize = Math.min(nonNullValues.length, 20);
        if (sampleSize > 5) {
            const sample = nonNullValues.slice(0, sampleSize).map(v => String(v).trim());
            // Check if at least 50% of the sample values can be parsed as dates.
            const parseableCount = sample.filter(v => !/^\d+$/.test(v) && !isNaN(Date.parse(v))).length;
            if (parseableCount / sampleSize >= 0.5) {
                return 'date';
            }
        }
    }

    // --- HEURISTIC 2: Check for numeric type ---
    const numericCount = nonNullValues.filter(isNumeric).length;
    if (numericCount / nonNullValues.length > 0.9) {
        return 'numeric';
    }

    // --- HEURISTIC 3: Fallback to strict value-based date check ---
    const stringValues = nonNullValues.map(v => String(v).trim());
    if (isLikelyDateColumnByValue(stringValues)) {
        return 'date';
    }

    // --- HEURISTIC 4: Check for categorical ---
    const uniqueValues = new Set(nonNullValues);
    if (uniqueValues.size / nonNullValues.length < 0.5 && uniqueValues.size < 50) {
        return 'categorical';
    }
    
    // Default to text if no other type fits
    return 'text';
}


export async function profileCsv(file: File): Promise<{ profile: ColumnProfile[], dataset: Record<string, any>[], headers: string[], rowCount: number }> {
    return new Promise((resolve, reject) => {
        Papa.parse<Record<string, any>>(file, {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: false, // Turn off dynamic typing to get original strings for better detection
            complete: (results) => {
                if (results.errors.length > 0) {
                    console.error("CSV Parsing errors:", results.errors);
                    return reject(new Error('Error parsing CSV file.'));
                }
                
                // Manually parse numeric types after profiling for more control
                const dataWithTypedNumerics = results.data.map(row => {
                    const newRow: Record<string, any> = {};
                    for (const key in row) {
                        const value = (row as any)[key];
                        newRow[key] = isNumeric(value) ? parseFloat(value) : value;
                    }
                    return newRow;
                });

                const data = dataWithTypedNumerics;
                const headers = results.meta.fields || [];
                
                if (data.length === 0 || headers.length === 0) {
                    return reject(new Error("CSV file is empty or headers could not be parsed."));
                }
                
                const profile: ColumnProfile[] = headers.map(header => {
                    // Use original string values from the initial parse for accurate type detection
                    const originalStringValues = results.data.map(row => (row as any)[header]?.toString() || '');
                    const columnType = getColumnType(header, originalStringValues);

                    const values = data.map(row => row[header]);
                    const nonNullValues = values.filter(v => v !== null && v !== undefined && v !== '');
                    const uniqueValues = new Set(nonNullValues);

                    const stats: ColumnStats = {
                        nulls: values.length - nonNullValues.length,
                        unique: uniqueValues.size,
                    };
                    
                    if (columnType === 'numeric') {
                        const numericValues = nonNullValues.map(v => parseFloat(v)).filter(v => !isNaN(v));
                        if(numericValues.length > 0) {
                            stats.mean = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
                            stats.min = Math.min(...numericValues);
                            stats.max = Math.max(...numericValues);
                        }
                    }
                    
                    // --- Data Quality Warnings ---
                    const warnings: DataQualityWarning[] = [];
                    const rowCount = data.length;
                    const nonNullCount = rowCount - stats.nulls;

                    // 1. High Missing Values
                    if (rowCount > 0) {
                        const missingPercentage = (stats.nulls / rowCount) * 100;
                        if (missingPercentage > 20) {
                            warnings.push({ type: 'missing', level: 'warning', message: `High percentage of missing values (${missingPercentage.toFixed(1)}%).` });
                        }
                    }

                    // 2. High Cardinality Checks (Context-Aware)
                    if (nonNullCount > 10 && stats.unique === nonNullCount) {
                        if (columnType === 'date') {
                            // Specific info for unique dates/timestamps
                            warnings.push({ type: 'cardinality', level: 'info', message: 'This appears to be a unique timestamp or date column.' });
                        } else {
                            // Generic warning for other types
                             warnings.push({ type: 'cardinality', level: 'info', message: 'All values are unique. This might be an ID column.' });
                        }
                    }

                    // 3. Single Value (constant)
                    if (stats.unique === 1 && nonNullCount > 1) {
                        warnings.push({ type: 'single_value', level: 'warning', message: 'This column contains only a single, constant value.' });
                    }

                    // 4. Outliers (for numeric columns)
                    if (columnType === 'numeric' && nonNullValues.length > 10) {
                        const numericValues = nonNullValues.map(v => parseFloat(v)).filter(v => !isNaN(v)).sort((a, b) => a - b);
                        if (numericValues.length > 10) {
                            const q1 = numericValues[Math.floor(numericValues.length * 0.25)];
                            const q3 = numericValues[Math.floor(numericValues.length * 0.75)];
                            const iqr = q3 - q1;
                            const lowerBound = q1 - 1.5 * iqr;
                            const upperBound = q3 + 1.5 * iqr;
                            const outlierCount = numericValues.filter(v => v < lowerBound || v > upperBound).length;
                            if (outlierCount > 0) {
                                warnings.push({ type: 'outliers', level: 'warning', message: `Detected ${outlierCount} potential outlier(s).` });
                            }
                        }
                    }

                    // 5. Inconsistent Data Types
                    if (columnType === 'numeric' && nonNullValues.length > 0) {
                        const failedParsingCount = nonNullValues.filter(v => typeof v !== 'number' && isNaN(parseFloat(v as string))).length;
                        if (failedParsingCount > 0) {
                            warnings.push({ type: 'inconsistent_type', level: 'warning', message: `${failedParsingCount} value(s) are not numeric (e.g., text mixed in).`});
                        }
                    }


                    return { name: header, type: columnType, stats, warnings };
                });
                
                resolve({ profile, dataset: data, headers, rowCount: data.length });
            },
            error: (error: Error) => {
                reject(error);
            }
        });
    });
}