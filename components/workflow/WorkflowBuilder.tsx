import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import ReactFlow, {
  ReactFlowProvider,
  useNodesState,
  useEdgesState,
  addEdge,
  Controls,
  Background,
  MiniMap,
  Connection,
  Edge,
  Node,
  BackgroundVariant,
  getIncomers,
  getOutgoers,
  getConnectedEdges,
  NodeProps,
} from 'reactflow';
import { Project, Workflow, Version, Transformation, ColumnProfile } from '../../types';
import { useNotifications } from '../../contexts/NotificationContext';
import NodePalette from './NodePalette';
import SettingsPanel from './SettingsPanel';
import { InputNode, DefaultNode } from './nodes';
import { executeWorkflow } from '../../lib/workflow-engine';
import { SpinnerIcon } from '../icons/SpinnerIcon';
import { fs } from '../../lib/file-system';
import { profileCsv } from '../../lib/api';

interface WorkflowBuilderProps {
  project: Project;
  onUpdateWorkflows: (workflows: Workflow[]) => void;
  onSaveVersion: (
    datasetId: string, 
    versionName: string, 
    csvData: string, 
    newHeaders: string[], 
    newRowCount: number,
    history: Transformation[]
  ) => Promise<{ updatedProject: Project; newVersion: Version } | null>;
  onWorkflowComplete: (datasetId: string, versionId: string) => void;
}

const nodeTypes = {
  datasetInput: InputNode,
  default: DefaultNode,
};

let id = 0;
const getId = () => `dnd-node_${id++}`;

// Cache for loaded schemas to avoid re-fetching
const schemaCache = new Map<string, { headers: string[]; profile: ColumnProfile[] }>();

const WorkflowBuilder: React.FC<WorkflowBuilderProps> = ({ project, onUpdateWorkflows, onSaveVersion, onWorkflowComplete }) => {
  const { addNotification } = useNotifications();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  
  const [activeWorkflowId, setActiveWorkflowId] = useState<string | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [inputSchema, setInputSchema] = useState<{ headers: string[]; profile: ColumnProfile[] } | null>(null);

  const workflows = useMemo(() => project.workflows || [], [project.workflows]);
  const activeWorkflow = useMemo(() => workflows.find(w => w.id === activeWorkflowId), [workflows, activeWorkflowId]);

  useEffect(() => {
    if (workflows.length > 0 && !activeWorkflowId) {
      setActiveWorkflowId(workflows[0].id);
    } else if (workflows.length === 0 && activeWorkflowId) {
      setActiveWorkflowId(null);
    }
  }, [workflows, activeWorkflowId]);
  
  // Effect to load the schema of the input node's selected dataset
  useEffect(() => {
    const fetchInputSchema = async () => {
        const inputNode = nodes.find(n => n.type === 'datasetInput');
        if (!inputNode || !inputNode.data.datasetId || !inputNode.data.versionId) {
            setInputSchema(null);
            return;
        }

        const cacheKey = `${inputNode.data.datasetId}-${inputNode.data.versionId}`;
        if (schemaCache.has(cacheKey)) {
            setInputSchema(schemaCache.get(cacheKey)!);
            return;
        }

        const dataset = project.collections.flatMap(c => c.datasets).find(d => d.id === inputNode.data.datasetId);
        const version = dataset?.versions.find(v => v.id === inputNode.data.versionId);
        if (!dataset || !version) {
             setInputSchema(null);
             return;
        }

        try {
            const csvContent = await fs.readFile(version.path);
            const file = new File([csvContent], dataset.filename, { type: "text/csv" });
            const { profile, headers } = await profileCsv(file);
            const schema = { headers, profile };
            schemaCache.set(cacheKey, schema);
            setInputSchema(schema);
        } catch(e) {
            console.error("Failed to load schema for input node", e);
            setInputSchema(null);
        }
    };
    fetchInputSchema();
  }, [nodes, project.collections]);


  useEffect(() => {
    if (activeWorkflow) {
      setNodes(activeWorkflow.nodes || []);
      setEdges(activeWorkflow.edges || []);
    } else {
      setNodes([]);
      setEdges([]);
    }
    setSelectedNode(null);
  }, [activeWorkflow, setNodes, setEdges]);

  const onNodesChangeWithSelection = useCallback((changes: any) => {
      onNodesChange(changes);
      changes.forEach((change: any) => {
          if (change.type === 'select' && change.selected) {
              const node = nodes.find(n => n.id === change.id);
              setSelectedNode(node || null);
          } else if (change.type === 'select' && !change.selected) {
              setSelectedNode(null);
          }
      });
  }, [onNodesChange, nodes]);
  
  const onConnect = useCallback((params: Edge | Connection) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    if (!reactFlowWrapper.current || !reactFlowInstance) return;
    const type = event.dataTransfer.getData('application/reactflow-node-type');
    const data = JSON.parse(event.dataTransfer.getData('application/reactflow-node-data'));
    if (typeof type === 'undefined' || !type) return;
    const position = reactFlowInstance.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const newNode: Node = { id: getId(), type: data.nodeType || 'default', position, data };
    setNodes((nds) => nds.concat(newNode));
  }, [reactFlowInstance, setNodes]);

  const handleUpdateNodeData = useCallback((nodeId: string, newData: any) => {
    setNodes((nds) => {
      const newNodes = nds.map((node) => {
        if (node.id === nodeId) {
          node.data = { ...node.data, ...newData };
        }
        return node;
      });
      setSelectedNode(prev => prev && prev.id === nodeId ? { ...prev, data: { ...prev.data, ...newData } } : prev);
      return newNodes;
    });
  }, [setNodes]);
  
  const handleDeleteNode = useCallback((nodeIdToDelete: string) => {
    setNodes(nds => nds.filter(node => node.id !== nodeIdToDelete));
    setEdges(eds => eds.filter(edge => edge.source !== nodeIdToDelete && edge.target !== nodeIdToDelete));
    if (selectedNode?.id === nodeIdToDelete) {
        setSelectedNode(null);
    }
  }, [setNodes, setEdges, selectedNode]);

  // FIX: Changed to accept nodeId and find the full node object to avoid type issues.
  const handleCopyNode = useCallback((nodeIdToCopy: string) => {
    const nodeToCopy = nodes.find(node => node.id === nodeIdToCopy);
    if (!nodeToCopy) return;

    const newNode: Node = {
      ...nodeToCopy,
      id: getId(),
      position: {
        x: nodeToCopy.position.x + 30,
        y: nodeToCopy.position.y + 30,
      },
      selected: false,
    };
    setNodes(nds => nds.concat(newNode));
  }, [nodes, setNodes]);

  const cleanNodeDataForSave = (node: Node) => {
      const { project, onUpdateNodeData, onDeleteNode, onCopyNode, ...restData } = node.data;
      return { ...node, data: restData };
  };

  const handleSaveWorkflow = (name: string) => {
    const cleanedNodes = nodes.map(cleanNodeDataForSave);
    if (!activeWorkflowId) {
      const newWorkflow: Workflow = { id: `wf-${Date.now()}`, name, nodes: cleanedNodes, edges };
      onUpdateWorkflows([...workflows, newWorkflow]);
      setActiveWorkflowId(newWorkflow.id);
      addNotification(`Workflow "${name}" created.`, 'success');
    } else {
      const updatedWorkflows = workflows.map(w => w.id === activeWorkflowId ? { ...w, name, nodes: cleanedNodes, edges } : w);
      onUpdateWorkflows(updatedWorkflows);
      addNotification(`Workflow "${name}" saved.`, 'success');
    }
  };

  const handleNewWorkflow = () => {
    setActiveWorkflowId(null);
    setNodes([]);
    setEdges([]);
    setSelectedNode(null);
  };

  const handleDeleteWorkflow = () => {
    if (!activeWorkflowId) return;
    if (window.confirm(`Are you sure you want to delete the workflow "${activeWorkflow?.name}"?`)) {
      onUpdateWorkflows(workflows.filter(w => w.id !== activeWorkflowId));
    }
  };

  const handleRunWorkflow = async () => {
    if (!activeWorkflow) { addNotification('No active workflow to run.', 'error'); return; }
    setIsExecuting(true);
    addNotification('Workflow execution started...', 'info');
    try {
      const cleanedNodes = nodes.map(cleanNodeDataForSave);
      const result = await executeWorkflow(cleanedNodes, edges, project, onSaveVersion, fs);
      if (result) onWorkflowComplete(result.finalDatasetId, result.finalVersionId);
      else addNotification('Workflow failed. Check console for details.', 'error');
    } catch (error: any) {
      console.error("Workflow execution error:", error);
      addNotification(`Workflow failed: ${error.message}`, 'error');
    } finally {
      setIsExecuting(false);
    }
  };
  
  const augmentedNodes = useMemo(() => nodes.map(node => ({
      ...node,
      data: { ...node.data, project, onUpdateNodeData: handleUpdateNodeData, onDeleteNode: handleDeleteNode, onCopyNode: handleCopyNode }
  })), [nodes, project, handleUpdateNodeData, handleDeleteNode, handleCopyNode]);

  const defaultEdgeOptions = {
    animated: true,
    type: 'smoothstep',
    style: { strokeWidth: 2, stroke: '#8B5CF6' },
  };

  return (
    <div className="flex h-full w-full relative">
        <NodePalette />
        <div className="flex-grow h-full" ref={reactFlowWrapper}>
            <ReactFlow
                nodes={augmentedNodes}
                edges={edges}
                onNodesChange={onNodesChangeWithSelection}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onInit={setReactFlowInstance}
                onDrop={onDrop}
                onDragOver={onDragOver}
                nodeTypes={nodeTypes}
                defaultEdgeOptions={defaultEdgeOptions}
                fitView
            >
                <Controls showInteractive={false} />
                <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
            </ReactFlow>
        </div>
        <SettingsPanel
            selectedNode={selectedNode}
            onUpdateNodeData={handleUpdateNodeData}
            project={project}
            inputSchema={inputSchema}
            workflows={workflows}
            activeWorkflow={activeWorkflow}
            onSelectWorkflow={setActiveWorkflowId}
            onSaveWorkflow={handleSaveWorkflow}
            onNewWorkflow={handleNewWorkflow}
            onDeleteWorkflow={handleDeleteWorkflow}
            // FIX: Corrected typo from onRunWorkflow to handleRunWorkflow.
            onRunWorkflow={handleRunWorkflow}
            isExecuting={isExecuting}
        />
        {isExecuting && (
            <div className="absolute inset-0 bg-white/70 dark:bg-dark-bg/80 flex items-center justify-center z-20">
                <div className="text-center p-6 bg-light-card dark:bg-dark-card rounded-lg shadow-lg border border-light-border dark:border-dark-border">
                    <SpinnerIcon className="w-12 h-12 text-brand-blue dark:text-brand-purple mx-auto mb-4" />
                    <p className="text-light-text-primary dark:text-dark-text-primary text-lg font-semibold">Executing Workflow...</p>
                    <p className="text-light-text-secondary dark:text-dark-text-secondary">Please wait while the steps are processed.</p>
                </div>
            </div>
        )}
    </div>
  );
};

const WorkflowBuilderWrapper: React.FC<WorkflowBuilderProps> = (props) => (
  <ReactFlowProvider>
    <WorkflowBuilder {...props} />
  </ReactFlowProvider>
);

export default WorkflowBuilderWrapper;