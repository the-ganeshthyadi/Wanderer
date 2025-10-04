// FIX: Removed self-import of `ColumnProfile` and `DataQualityWarning` which conflicted with local declarations in this file.

// Fix: Provide type definitions used across the application.
export interface ColumnStats {
  nulls: number;
  unique: number;
  mean?: number;
  min?: number;
  max?: number;
}

export interface DataQualityWarning {
    type: 'missing' | 'cardinality' | 'single_value' | 'outliers' | 'inconsistent_type';
    level: 'warning' | 'info';
    message: string;
}

export interface ColumnProfile {
  name: string;
  type: 'numeric' | 'categorical' | 'date' | 'text';
  stats: ColumnStats;
  warnings?: DataQualityWarning[];
}

export interface Transformation {
    id: string;
    type: string;
    description: string;
    params: Record<string, any>;
}

export interface Version {
  id: string;
  name:string;
  createdAt: string;
  rowCount: number;
  headers: string[];
  path: string; // Path to the data file
  data?: Record<string, any>[]; // Optional, loaded on demand
  profile?: ColumnProfile[]; // Optional, loaded on demand
  transformations?: Transformation[]; // Optional, for preprocessing history
}

export interface Dataset {
  id: string;
  filename: string;
  createdAt: string;
  versions: Version[];
  tags?: string[];
  directory: string;
}

// Fix: Add Collection type to group datasets within a project.
export interface Collection {
  id: string;
  name: string;
  datasets: Dataset[];
}

// FIX: Export StagedFile type for use in App.tsx and DataIngestion.tsx.
export interface StagedFile {
    file: File;
    tags: string[];
}

export type GoalType = 'greater_than' | 'less_than' | 'in_range';
export type GoalAggregation = 'average' | 'sum' | 'min' | 'max' | 'count';

export interface Goal {
  id: string;
  datasetId: string;
  name: string;
  metricColumn: string;
  aggregation: GoalAggregation;
  goalType: GoalType;
  targetValue: number;
  targetValueUpper?: number; // For 'in_range'
  groupByColumn?: string | null;
}

export type VisualType = 'profiler_chart' | 'visualizer_chart' | 'timeseries_chart' | 'correlation_heatmap' | 'correlation_scatter' | 'correlation_cat_numeric' | 'correlation_cat_cat' | 'comparison_summary' | 'comparison_chart' | 'comparison_time_trend';

export interface VisualConfig {
  id: string;
  type: VisualType;
  sourceTab: 'profiler' | 'visualizer' | 'time-series' | 'correlation' | 'comparison';
  title: string;
  datasetId: string;
  versionId: string;
  config: Record<string, any>;
}


export interface JournalEntry {
    id: string;
    title: string;
    content: string;
    tags: string[];
    createdAt: string;
    pinnedVisuals?: VisualConfig[];
}

// From reactflow, but defined here to avoid import issues in types.ts
export interface RFNode {
  id: string;
  position: { x: number; y: number };
  data: any;
  type?: string;
  width?: number | null;
  height?: number | null;
}

export interface RFEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export interface Workflow {
  id: string;
  name: string;
  nodes: RFNode[];
  edges: RFEdge[];
}

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  // Fix: Replace flat datasets array with collections to support grouping.
  collections: Collection[];
  goals: Goal[];
  journalEntries: JournalEntry[];
  workflows?: Workflow[];
}

export interface Workspace {
  name: string;
  createdAt: string | null;
}

export type NotificationType = 'success' | 'error' | 'info' | 'warning';

export interface Notification {
  id: string;
  message: string;
  type: NotificationType;
  duration?: number;
  read: boolean;
  timestamp: string;
}