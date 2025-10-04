import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Project, StagedFile, Workspace, Dataset, Version, Collection, Goal, JournalEntry, Transformation, Workflow } from './types';
import { Tool } from './components/Sidebar';
import { fs } from './lib/file-system';
import { useNotifications } from './contexts/NotificationContext';

// Component Imports
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ProjectsDashboard from './components/ProjectsDashboard';
import DataIngestion from './components/DataIngestion';
import ProjectView from './components/ProjectView';
import DataProfiler from './components/DataProfiler';
import DataPreprocessing from './components/DataPreprocessing';
import VisualizationDashboard from './components/VisualizationDashboard';
import TimeSeriesTracker from './components/TimeSeriesTracker';
import CorrelationExplorer from './components/CorrelationExplorer';
import ComparisonTool from './components/ComparisonTool';
import GoalTracker from './components/GoalTracker';
import DataJournal from './components/DataJournal';
import WorkflowBuilder from './components/workflow/WorkflowBuilder';
import NotificationContainer from './components/NotificationContainer';
import WorkspaceDashboard from './components/WorkspaceDashboard';
import CreateWorkspaceModal from './components/CreateWorkspaceModal';
import ConfirmationModal from './components/ConfirmationModal';
import RenameWorkspaceModal from './components/RenameWorkspaceModal';
import RenameProjectModal from './components/RenameProjectModal';
import ActiveDatasetSelector from './components/ActiveDatasetSelector';
import { useTheme } from './contexts/ThemeContext';

const APP_STATE_KEY = 'dataInsightsAppState';

const loadInitialState = () => {
    try {
        const savedState = localStorage.getItem(APP_STATE_KEY);
        if (savedState) {
            const parsed = JSON.parse(savedState);
            return {
                activeWorkspace: parsed.activeWorkspace || null,
                activeProjectId: parsed.activeProjectId || null,
                activeDatasetId: parsed.activeDatasetId || null,
                activeVersionId: parsed.activeVersionId || null,
                view: parsed.view || 'projects-dashboard',
                selectedTool: parsed.selectedTool || 'datasets',
                isSidebarCollapsed: parsed.isSidebarCollapsed || false,
            };
        }
    } catch (error) {
        console.error('Failed to load state from localStorage:', error);
    }
    return {
        activeWorkspace: null,
        activeProjectId: null,
        activeDatasetId: null,
        activeVersionId: null,
        view: 'projects-dashboard',
        selectedTool: 'datasets',
        isSidebarCollapsed: false,
    };
};


const App: React.FC = () => {
    const { theme } = useTheme();
    const [initialState] = useState(loadInitialState);
    const [isLoading, setIsLoading] = useState(true);
    const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
    const [activeWorkspace, setActiveWorkspace] = useState<string | null>(initialState.activeWorkspace);
    const [projects, setProjects] = useState<Project[]>([]);
    const [activeProject, setActiveProject] = useState<Project | null>(null);
    const [activeDatasetId, setActiveDatasetId] = useState<string | null>(initialState.activeDatasetId);
    const [activeVersionId, setActiveVersionId] = useState<string | null>(initialState.activeVersionId);
    const [view, setView] = useState<'projects-dashboard' | 'data-ingestion'>(initialState.view);
    const [dataIngestionMode, setDataIngestionMode] = useState<'new-project' | 'add-datasets'>('new-project');
    const [selectedTool, setSelectedTool] = useState<Tool>(initialState.selectedTool);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(initialState.isSidebarCollapsed);
    const [isCreateWorkspaceModalOpen, setCreateWorkspaceModalOpen] = useState(false);
    const [workspaceToDelete, setWorkspaceToDelete] = useState<string | null>(null);
    const [workspaceToRename, setWorkspaceToRename] = useState<Workspace | null>(null);
    const [projectToRename, setProjectToRename] = useState<Project | null>(null);
    
    const { addNotification } = useNotifications();

    const activeDataset = useMemo(() => {
        if (!activeProject || !activeDatasetId) return null;
        for (const collection of activeProject.collections) {
            const found = collection.datasets.find(d => d.id === activeDatasetId);
            if (found) return found;
        }
        if (activeDatasetId) setActiveDatasetId(null);
        return null;
    }, [activeProject, activeDatasetId]);

    const activeVersion = useMemo(() => {
        if (!activeDataset || !activeVersionId) return null;
        const found = activeDataset.versions.find(v => v.id === activeVersionId);
        if (found) return found;
        if (activeVersionId) setActiveVersionId(null);
        return null;
    }, [activeDataset, activeVersionId]);

    useEffect(() => {
        const stateToSave = {
            activeWorkspace,
            activeProjectId: activeProject?.id || null,
            activeDatasetId,
            activeVersionId,
            view,
            selectedTool,
            isSidebarCollapsed,
        };
        try {
            localStorage.setItem(APP_STATE_KEY, JSON.stringify(stateToSave));
        } catch (error) {
            console.error('Failed to save state to localStorage:', error);
        }
    }, [activeWorkspace, activeProject, activeDatasetId, activeVersionId, view, selectedTool, isSidebarCollapsed]);

    useEffect(() => {
        const init = async () => {
            try {
                setIsLoading(true);
                await fs.initialize();
                const loadedWorkspaces = await fs.getWorkspaces();
                setWorkspaces(loadedWorkspaces);
                if (initialState.activeWorkspace && loadedWorkspaces.some(w => w.name === initialState.activeWorkspace)) {
                    await fs.setActiveWorkspace(initialState.activeWorkspace);
                } else {
                    setActiveWorkspace(null);
                    setActiveProject(null);
                }
            } catch (error: any) {
                addNotification(error.message || 'Failed to initialize file system.', 'error');
                setActiveWorkspace(null);
            } finally {
                setIsLoading(false);
            }
        };
        init();
    }, []);

    const loadProjects = useCallback(async () => {
        try {
            const loadedProjects = await fs.loadProjects();
            setProjects(loadedProjects);
            setActiveProject(currentActiveProject => {
                if (currentActiveProject && !loadedProjects.some(p => p.id === currentActiveProject.id)) {
                    return null;
                }
                return currentActiveProject;
            });
        } catch (error: any) {
            addNotification(error.message || 'Failed to load projects.', 'error');
        }
    }, [addNotification]);

    useEffect(() => {
        if (!isLoading && activeWorkspace) {
            loadProjects();
        } else if (!activeWorkspace) {
            setProjects([]);
            setActiveProject(null);
        }
    }, [activeWorkspace, isLoading, loadProjects]);

    useEffect(() => {
        if (projects.length > 0 && initialState.activeProjectId && !activeProject) {
            const projectToRestore = projects.find(p => p.id === initialState.activeProjectId);
            if (projectToRestore) {
                setActiveProject(projectToRestore);
            }
        }
    }, [projects, initialState.activeProjectId, activeProject]);
    
    const loadWorkspaces = useCallback(async () => {
        try {
            const loadedWorkspaces = await fs.getWorkspaces();
            setWorkspaces(loadedWorkspaces);
        } catch (error: any) {
            addNotification(error.message || 'Failed to load workspaces.', 'error');
        }
    }, [addNotification]);
    
    const handleSelectWorkspace = useCallback(async (name: string) => {
        const success = await fs.setActiveWorkspace(name);
        if (success) {
            setActiveWorkspace(name);
        } else {
            addNotification(`Could not activate workspace: ${name}`, 'error');
        }
    }, [addNotification]);
    
    const handleSwitchWorkspace = useCallback(() => {
        fs.clearActiveWorkspace();
        localStorage.removeItem(APP_STATE_KEY);
        setActiveWorkspace(null);
        setActiveProject(null);
        setActiveDatasetId(null);
        setActiveVersionId(null);
        setProjects([]);
        setView('projects-dashboard');
        setSelectedTool('datasets');
    }, []);

    const handleCreateWorkspace = useCallback(async (name: string) => {
        try {
            await fs.createWorkspace(name);
            addNotification(`Workspace "${name}" created successfully.`, 'success');
            await loadWorkspaces();
        } catch (error: any) {
            addNotification(error.message || 'Failed to create workspace.', 'error');
        } finally {
            setCreateWorkspaceModalOpen(false);
        }
    }, [addNotification, loadWorkspaces]);
    
    const handleDeleteWorkspace = useCallback(async () => {
        if (!workspaceToDelete) return;
        try {
            await fs.deleteWorkspace(workspaceToDelete);
            addNotification(`Workspace "${workspaceToDelete}" deleted.`, 'success');
            await loadWorkspaces();
            if (activeWorkspace === workspaceToDelete) {
                handleSwitchWorkspace();
            }
        } catch (error: any) {
            addNotification(error.message || 'Failed to delete workspace.', 'error');
        } finally {
            setWorkspaceToDelete(null);
        }
    }, [workspaceToDelete, addNotification, loadWorkspaces, activeWorkspace, handleSwitchWorkspace]);

    const handleRenameWorkspace = useCallback(async (newName: string) => {
        if (!workspaceToRename) return;
        try {
            const oldName = workspaceToRename.name;
            await fs.renameWorkspace(oldName, newName);
            addNotification(`Workspace renamed to "${newName}".`, 'success');
            if (activeWorkspace === oldName) {
                setActiveWorkspace(newName);
                await fs.setActiveWorkspace(newName);
            }
            await loadWorkspaces();
        } catch (error: any) {
            addNotification(error.message || 'Failed to rename workspace.', 'error');
        } finally {
            setWorkspaceToRename(null);
        }
    }, [workspaceToRename, addNotification, loadWorkspaces, activeWorkspace]);

    const handleExportWorkspace = useCallback(async (name: string) => {
        try {
            await fs.exportWorkspace(name);
            addNotification(`Exporting workspace "${name}"...`, 'info');
        } catch (error: any) {
            addNotification(error.message || 'Failed to export workspace.', 'error');
        }
    }, [addNotification]);

    const handleImportWorkspace = useCallback(async (file: File) => {
        try {
            await fs.importWorkspace(file);
            addNotification(`Workspace imported successfully.`, 'success');
            await loadWorkspaces();
        } catch (error: any) {
            addNotification(error.message || 'Failed to import workspace.', 'error');
        }
    }, [addNotification, loadWorkspaces]);

    const saveProjectMetadata = useCallback(async (project: Project) => {
        const projectDir = project.name;
        const metaPath = `${projectDir}/metadata.json`;
        const sanitizedProject = {
            ...project,
            collections: project.collections.map(c => ({
                ...c,
                datasets: c.datasets.map(d => d.id)
            }))
        };
        await fs.writeFile(metaPath, JSON.stringify(sanitizedProject, null, 2));
    }, []);

    const handleSelectProject = useCallback((projectId: string) => {
        const project = projects.find(p => p.id === projectId);
        if (project) {
            setActiveProject(project);
            setSelectedTool('datasets');
            setActiveDatasetId(null);
            setActiveVersionId(null);
        }
    }, [projects]);
    
    const handleNavigateHome = useCallback(() => {
        setActiveProject(null);
        setActiveDatasetId(null);
        setActiveVersionId(null);
        setView('projects-dashboard');
        setSelectedTool('datasets');
    }, []);

    const handleNewProject = useCallback(() => {
        setDataIngestionMode('new-project');
        setView('data-ingestion');
    }, []);

    const handleDeleteProject = useCallback(async (project: Project) => {
        if (window.confirm(`Are you sure you want to delete the project "${project.name}" and all its data? This action is irreversible.`)) {
            try {
                await fs.deleteProject(project.name);
                addNotification(`Project "${project.name}" deleted.`, 'success');
                if (activeProject?.id === project.id) {
                    handleNavigateHome();
                }
                await loadProjects();
            } catch (error: any) {
                addNotification(error.message || `Failed to delete project "${project.name}".`, 'error');
            }
        }
    }, [activeProject, addNotification, loadProjects, handleNavigateHome]);

    const handleRenameProject = useCallback(async (newName: string) => {
        if (!projectToRename) return;
        try {
            const oldName = projectToRename.name;
            await fs.rename(oldName, newName);
            const updatedProject = { ...projectToRename, name: newName };
            await fs.writeFile(`${newName}/metadata.json`, JSON.stringify(updatedProject, null, 2));
            addNotification(`Project renamed to "${newName}".`, 'success');
            await loadProjects();
            if (activeProject?.id === projectToRename.id) {
                setActiveProject(updatedProject);
            }
        } catch (error: any) {
            addNotification(error.message || 'Failed to rename project.', 'error');
        } finally {
            setProjectToRename(null);
        }
    }, [projectToRename, activeProject, addNotification, loadProjects]);

    const handleCreateProject = useCallback(async (projectName: string, files: StagedFile[]) => {
        try {
            if (projects.some(p => p.name.toLowerCase() === projectName.toLowerCase())) {
                throw new Error(`Project "${projectName}" already exists.`);
            }
            await fs.mkdir(projectName);
            const projectId = `proj-${Date.now()}`;
            const newProject: Project = {
                id: projectId,
                name: projectName,
                createdAt: new Date().toISOString(),
                collections: [{
                    id: `col-ungrouped-${projectId}`,
                    name: "Ungrouped",
                    datasets: []
                }],
                goals: [],
                journalEntries: [],
                workflows: [],
            };
            for (const stagedFile of files) {
                const datasetId = `dset-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
                const datasetDir = `${projectName}/${datasetId}`;
                await fs.mkdir(datasetDir);
                const versionId = `ver-${Date.now()}`;
                const versionPath = `${datasetDir}/${versionId}.csv`;
                await fs.writeFile(versionPath, await stagedFile.file.text());
                const newVersion: Version = {
                    id: versionId, name: "Initial version", createdAt: new Date().toISOString(),
                    rowCount: 0, headers: [], path: versionPath,
                };
                const newDataset: Dataset = {
                    id: datasetId, filename: stagedFile.file.name, createdAt: new Date().toISOString(),
                    versions: [newVersion], tags: stagedFile.tags, directory: datasetDir,
                };
                const datasetMetaPath = `${datasetDir}/metadata.json`;
                await fs.writeFile(datasetMetaPath, JSON.stringify(newDataset, null, 2));
                newProject.collections[0].datasets.push(newDataset);
            }
            await saveProjectMetadata(newProject);
            addNotification(`Project "${projectName}" created successfully.`, 'success');
            await loadProjects();
            const loadedProjects = await fs.loadProjects();
            const loadedProject = loadedProjects.find(p => p.id === newProject.id);
            if (loadedProject) {
                setActiveProject(loadedProject);
                setSelectedTool('datasets');
            }
            setView('projects-dashboard'); 
        } catch (error: any) {
            addNotification(error.message || `Failed to create project "${projectName}".`, 'error');
        }
    }, [projects, addNotification, loadProjects, saveProjectMetadata]);

    const handleAddDatasets = useCallback(() => {
        setDataIngestionMode('add-datasets');
        setView('data-ingestion');
    }, []);

    const handleAddDatasetsToProject = useCallback(async (files: StagedFile[]) => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject, collections: activeProject.collections.map(c => ({...c, datasets: [...c.datasets]})) };
            let ungrouped = projectToUpdate.collections.find(c => c.name === "Ungrouped");
            if (!ungrouped) {
                ungrouped = { id: `col-ungrouped-${projectToUpdate.id}`, name: "Ungrouped", datasets: [] };
                projectToUpdate.collections.push(ungrouped);
            }
            for (const stagedFile of files) {
                const datasetId = `dset-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
                const datasetDir = `${projectToUpdate.name}/${datasetId}`;
                await fs.mkdir(datasetDir);
                const versionId = `ver-${Date.now()}`;
                const versionPath = `${datasetDir}/${versionId}.csv`;
                await fs.writeFile(versionPath, await stagedFile.file.text());
                const newVersion: Version = {
                    id: versionId, name: "Initial version", createdAt: new Date().toISOString(),
                    rowCount: 0, headers: [], path: versionPath
                };
                const newDataset: Dataset = {
                    id: datasetId, filename: stagedFile.file.name, createdAt: new Date().toISOString(),
                    versions: [newVersion], tags: stagedFile.tags, directory: datasetDir,
                };
                await fs.writeFile(`${datasetDir}/metadata.json`, JSON.stringify(newDataset, null, 2));
                ungrouped.datasets.push(newDataset);
            }
            await saveProjectMetadata(projectToUpdate);
            const reloadedProjects = await fs.loadProjects();
            const reloadedProject = reloadedProjects.find(p => p.id === projectToUpdate.id);
            setProjects(reloadedProjects);
            if (reloadedProject) setActiveProject(reloadedProject);
            setView('projects-dashboard');
            addNotification(`${files.length} dataset(s) added to "${projectToUpdate.name}".`, 'success');
        } catch (error: any) {
            addNotification(error.message || 'Failed to add datasets.', 'error');
        }
    }, [activeProject, addNotification, saveProjectMetadata]);

    const handleSaveNewVersion = useCallback(async (
        datasetId: string, versionName: string, csvData: string, 
        newHeaders: string[], newRowCount: number, history: Transformation[]
    ) => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject, collections: activeProject.collections.map(c => ({...c})) };
            let datasetToUpdate: Dataset | undefined;
            for (const collection of projectToUpdate.collections) {
                datasetToUpdate = collection.datasets.find(d => d.id === datasetId);
                if (datasetToUpdate) break;
            }
            if (!datasetToUpdate) throw new Error("Target dataset not found.");
            const versionId = `ver-${Date.now()}`;
            const versionPath = `${datasetToUpdate.directory}/${versionId}.csv`;
            await fs.writeFile(versionPath, csvData);
            const newVersion: Version = {
                id: versionId, name: versionName, createdAt: new Date().toISOString(),
                rowCount: newRowCount, headers: newHeaders, path: versionPath, transformations: history,
            };
            datasetToUpdate.versions.push(newVersion);
            await fs.writeFile(`${datasetToUpdate.directory}/metadata.json`, JSON.stringify(datasetToUpdate, null, 2));
            await loadProjects();
            addNotification(`New version "${versionName}" saved successfully.`, 'success');
        } catch (error: any) {
            addNotification(error.message || "Failed to save new version.", 'error');
        }
    }, [activeProject, addNotification, loadProjects]);

    const handleSaveVersionForWorkflow = useCallback(async (
        datasetId: string, versionName: string, csvData: string, 
        newHeaders: string[], newRowCount: number, history: Transformation[]
    ): Promise<{ updatedProject: Project, newVersion: Version } | null> => {
        if (!activeProject) return null;
        const projectToUpdate = JSON.parse(JSON.stringify(activeProject));
        let datasetToUpdate: Dataset | undefined;
        for (const collection of projectToUpdate.collections) {
            datasetToUpdate = collection.datasets.find((d: Dataset) => d.id === datasetId);
            if (datasetToUpdate) break;
        }
        if (!datasetToUpdate) throw new Error("Target dataset not found for workflow.");
        const versionId = `ver-${Date.now()}`;
        const versionPath = `${datasetToUpdate.directory}/${versionId}.csv`;
        await fs.writeFile(versionPath, csvData);
        const newVersion: Version = {
            id: versionId, name: versionName, createdAt: new Date().toISOString(),
            rowCount: newRowCount, headers: newHeaders, path: versionPath, transformations: history,
        };
        datasetToUpdate.versions.push(newVersion);
        await fs.writeFile(`${datasetToUpdate.directory}/metadata.json`, JSON.stringify(datasetToUpdate, null, 2));
        setActiveProject(projectToUpdate);
        setProjects(currentProjects => currentProjects.map(p => p.id === projectToUpdate.id ? projectToUpdate : p));
        return { updatedProject: projectToUpdate, newVersion };
    }, [activeProject]);

    const handleCreateCollection = useCallback(async (collectionName: string) => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject };
            if (projectToUpdate.collections.some(c => c.name.toLowerCase() === collectionName.toLowerCase())) {
                throw new Error("Collection name already exists.");
            }
            const newCollection: Collection = { id: `col-${Date.now()}`, name: collectionName, datasets: [] };
            projectToUpdate.collections.push(newCollection);
            await saveProjectMetadata(projectToUpdate);
            setActiveProject(projectToUpdate);
            addNotification(`Collection "${collectionName}" created.`, 'success');
        } catch (error: any) {
            addNotification(error.message || 'Failed to create collection.', 'error');
        }
    }, [activeProject, addNotification, saveProjectMetadata]);

    const handleMoveDatasetToCollection = useCallback(async (datasetId: string, newCollectionName: string) => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject, collections: activeProject.collections.map(c => ({...c, datasets: [...c.datasets]})) };
            let datasetToMove: Dataset | undefined;
            for (const collection of projectToUpdate.collections) {
                const index = collection.datasets.findIndex(d => d.id === datasetId);
                if (index > -1) { [datasetToMove] = collection.datasets.splice(index, 1); break; }
            }
            if (!datasetToMove) throw new Error("Dataset not found.");
            let destCollection = projectToUpdate.collections.find(c => c.name === newCollectionName);
            if (!destCollection) {
                destCollection = { id: `col-${Date.now()}`, name: newCollectionName, datasets: [] };
                projectToUpdate.collections.push(destCollection);
            }
            destCollection.datasets.push(datasetToMove);
            await saveProjectMetadata(projectToUpdate);
            setActiveProject(projectToUpdate);
            addNotification(`Dataset moved to "${newCollectionName}".`, 'success');
        } catch (error: any) {
            addNotification(error.message || "Failed to move dataset.", 'error');
        }
    }, [activeProject, addNotification, saveProjectMetadata]);
    
    const handleDeleteDatasets = useCallback(async (datasetIds: string[]) => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject, collections: activeProject.collections.map(c => ({...c})) };
            const datasetsToDelete: Dataset[] = [];
            projectToUpdate.collections.forEach(collection => {
                const remaining = [];
                for (const dataset of collection.datasets) {
                    if (datasetIds.includes(dataset.id)) datasetsToDelete.push(dataset);
                    else remaining.push(dataset);
                }
                collection.datasets = remaining;
            });
            for (const dataset of datasetsToDelete) await fs.delete(`${projectToUpdate.name}/${dataset.id}`);
            await saveProjectMetadata(projectToUpdate);
            setActiveProject(projectToUpdate);
            if (activeDatasetId && datasetIds.includes(activeDatasetId)) {
                setActiveDatasetId(null);
                setActiveVersionId(null);
            }
            addNotification(`${datasetIds.length} dataset(s) deleted.`, 'success');
        } catch (error: any) {
             addNotification(error.message || "Failed to delete datasets.", 'error');
        }
    }, [activeProject, activeDatasetId, addNotification, saveProjectMetadata]);

    const handleUpdateTags = useCallback(async (datasetIds: string[], tags: string[], mode: 'append' | 'set') => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject, collections: activeProject.collections.map(c => ({...c})) };
            const datasetsToUpdate: { dataset: Dataset; metaPath: string }[] = [];
            projectToUpdate.collections.forEach(collection => {
                collection.datasets.forEach(dataset => {
                    if (datasetIds.includes(dataset.id)) {
                        const currentTags = new Set(dataset.tags || []);
                        if (mode === 'set') dataset.tags = tags;
                        else { tags.forEach(t => currentTags.add(t)); dataset.tags = Array.from(currentTags); }
                        datasetsToUpdate.push({ dataset, metaPath: `${projectToUpdate.name}/${dataset.id}/metadata.json` });
                    }
                });
            });
            for (const { dataset, metaPath } of datasetsToUpdate) {
                await fs.writeFile(metaPath, JSON.stringify(dataset, null, 2));
            }
            setActiveProject(projectToUpdate);
            addNotification(`Tags updated for ${datasetIds.length} dataset(s).`, 'success');
        } catch(e: any) {
            addNotification(e.message || "Failed to update tags.", 'error');
        }
    }, [activeProject, addNotification]);

    const handleUpdateGoals = useCallback(async (goals: Goal[]) => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject, goals };
            await saveProjectMetadata(projectToUpdate);
            setActiveProject(projectToUpdate);
            addNotification('Goals updated successfully.', 'success');
        } catch (error: any) {
            addNotification(error.message || 'Failed to update goals.', 'error');
        }
    }, [activeProject, addNotification, saveProjectMetadata]);

    const handleUpdateJournalEntries = useCallback(async (entries: JournalEntry[]) => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject, journalEntries: entries };
            await saveProjectMetadata(projectToUpdate);
            setActiveProject(projectToUpdate);
            addNotification('Journal updated successfully.', 'success');
        } catch (error: any) {
            addNotification(error.message || 'Failed to update journal.', 'error');
        }
    }, [activeProject, addNotification, saveProjectMetadata]);

    const handleUpdateWorkflows = useCallback(async (workflows: Workflow[]) => {
        if (!activeProject) return;
        try {
            const projectToUpdate = { ...activeProject, workflows };
            await saveProjectMetadata(projectToUpdate);
            setActiveProject(projectToUpdate);
            addNotification('Workflows updated successfully.', 'success');
        } catch (error: any) {
            addNotification(error.message || 'Failed to update workflows.', 'error');
        }
    }, [activeProject, addNotification, saveProjectMetadata]);

    const handleWorkflowComplete = useCallback((datasetId: string, versionId: string) => {
        setActiveDatasetId(datasetId);
        setActiveVersionId(versionId);
        addNotification('Workflow executed successfully! Active dataset has been updated.', 'success');
        setSelectedTool('profiler');
    }, [addNotification]);

    const renderProjectContent = () => {
        if (view === 'data-ingestion') {
            return <DataIngestion 
                        mode={dataIngestionMode}
                        onCreateProject={handleCreateProject}
                        onAddDatasets={handleAddDatasetsToProject}
                    />;
        }

        if (!activeProject) {
            return <ProjectsDashboard 
                        projects={projects}
                        onSelectProject={handleSelectProject}
                        onNewProject={handleNewProject}
                        onDeleteProject={handleDeleteProject}
                    />;
        }

        if (selectedTool === 'workflow') {
            return <WorkflowBuilder project={activeProject} onUpdateWorkflows={handleUpdateWorkflows} onSaveVersion={handleSaveVersionForWorkflow} onWorkflowComplete={handleWorkflowComplete} />;
        }

        const handleDatasetSelect = (datasetId: string) => {
            setActiveDatasetId(datasetId);
            const dataset = activeProject.collections.flatMap(c => c.datasets).find(d => d.id === datasetId);
            if (dataset && dataset.versions.length > 0) {
                const latestVersion = [...dataset.versions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
                setActiveVersionId(latestVersion.id);
            } else {
                setActiveVersionId(null);
            }
        };

        const renderActiveTool = () => {
            if (selectedTool !== 'datasets' && selectedTool !== 'journal' && (!activeDataset || !activeVersion)) {
                return (
                    <div className="flex items-center justify-center h-full text-center p-8 bg-light-card dark:bg-dark-card rounded-lg border border-light-border dark:border-dark-border">
                        <div>
                            <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">No Active Dataset</h3>
                            <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Please select a dataset and version from the dropdowns above to use this tool.</p>
                        </div>
                    </div>
                );
            }

            switch (selectedTool) {
                case 'datasets':
                    return <ProjectView 
                                project={activeProject} 
                                onAddDatasets={handleAddDatasets} 
                                onCreateCollection={handleCreateCollection}
                                onMoveDatasetToCollection={handleMoveDatasetToCollection}
                                onDeleteDatasets={handleDeleteDatasets}
                                onUpdateTags={handleUpdateTags}
                            />;
                case 'preprocessing': return <DataPreprocessing project={activeProject} dataset={activeDataset} version={activeVersion} onSaveNewVersion={handleSaveNewVersion} />;
                case 'profiler': return <DataProfiler project={activeProject} dataset={activeDataset} version={activeVersion} onUpdateEntries={handleUpdateJournalEntries} />;
                case 'visualizer': return <VisualizationDashboard project={activeProject} dataset={activeDataset} version={activeVersion} onUpdateEntries={handleUpdateJournalEntries} />;
                case 'time-series': return <TimeSeriesTracker project={activeProject} dataset={activeDataset} version={activeVersion} onUpdateEntries={handleUpdateJournalEntries} />;
                case 'correlation': return <CorrelationExplorer project={activeProject} dataset={activeDataset} version={activeVersion} onUpdateEntries={handleUpdateJournalEntries} />;
                case 'comparison': return <ComparisonTool project={activeProject} dataset={activeDataset} version={activeVersion} onUpdateEntries={handleUpdateJournalEntries} />;
                case 'goal': return <GoalTracker project={activeProject} dataset={activeDataset} version={activeVersion} onUpdateGoals={handleUpdateGoals} />;
                case 'journal': return <DataJournal project={activeProject} onUpdateEntries={handleUpdateJournalEntries} />;
                default:
                    return <p>Tool not implemented.</p>;
            }
        };
        
        return (
            <div className="flex flex-col h-full">
                <ActiveDatasetSelector 
                    project={activeProject}
                    activeDatasetId={activeDatasetId}
                    activeVersionId={activeVersionId}
                    onDatasetChange={handleDatasetSelect}
                    onVersionChange={setActiveVersionId}
                />
                <div className="mt-6 flex-1 min-h-0">
                    {renderActiveTool()}
                </div>
            </div>
        )
    };
    
    if (isLoading) {
        return <div className="bg-light-bg dark:bg-dark-bg text-light-text-primary dark:text-dark-text-primary h-screen flex items-center justify-center">Loading...</div>;
    }

    if (!activeWorkspace) {
        return (
            <div className={`bg-light-bg dark:bg-dark-bg text-light-text-primary dark:text-dark-text-primary h-screen ${theme}`}>
                <WorkspaceDashboard 
                    workspaces={workspaces}
                    onSelect={handleSelectWorkspace}
                    onTriggerCreate={() => setCreateWorkspaceModalOpen(true)}
                    onDelete={(name) => setWorkspaceToDelete(name)}
                    onRename={setWorkspaceToRename}
                    onExport={handleExportWorkspace}
                    onImport={handleImportWorkspace}
                />
                <CreateWorkspaceModal 
                    isOpen={isCreateWorkspaceModalOpen}
                    existingWorkspaces={workspaces.map(w => w.name)}
                    onClose={() => setCreateWorkspaceModalOpen(false)}
                    onCreate={handleCreateWorkspace}
                />
                <ConfirmationModal 
                    isOpen={!!workspaceToDelete}
                    title="Delete Workspace"
                    message={<>Are you sure you want to delete <strong>{workspaceToDelete}</strong>? This will permanently remove all projects and data within it. This action cannot be undone.</>}
                    confirmText="Delete"
                    confirmButtonClass="bg-red-600 hover:bg-red-700"
                    onConfirm={handleDeleteWorkspace}
                    onCancel={() => setWorkspaceToDelete(null)}
                />
                {workspaceToRename && (
                    <RenameWorkspaceModal
                        currentName={workspaceToRename.name}
                        existingWorkspaces={workspaces.map(w => w.name)}
                        onClose={() => setWorkspaceToRename(null)}
                        onRename={handleRenameWorkspace}
                    />
                )}
                <NotificationContainer />
            </div>
        );
    }

    return (
        <div className={`flex h-screen bg-light-bg-secondary dark:bg-dark-bg-secondary font-sans ${theme} overflow-x-hidden`}>
            <Sidebar
                onSelectTool={setSelectedTool}
                onNavigateHome={handleNavigateHome}
                selectedTool={selectedTool}
                hasActiveProject={!!activeProject}
                isCollapsed={isSidebarCollapsed}
                onToggle={() => setIsSidebarCollapsed(prev => !prev)}
            />
            <div className={`flex flex-col flex-1 overflow-hidden transition-all duration-300 ${isSidebarCollapsed ? 'pl-20' : 'pl-64'}`}>
                <Header 
                    onSwitchWorkspace={handleSwitchWorkspace} 
                    activeProject={activeProject} 
                    projects={projects}
                    onSelectProject={handleSelectProject}
                    onTriggerRename={() => setProjectToRename(activeProject)}
                />
                <main className={`flex-1 overflow-y-auto ${selectedTool === 'workflow' ? 'p-0' : 'p-6'}`}>
                    {renderProjectContent()}
                </main>
            </div>
            {projectToRename && (
                <RenameProjectModal
                    currentName={projectToRename.name}
                    existingProjects={projects.map(p => p.name)}
                    onClose={() => setProjectToRename(null)}
                    onRename={handleRenameProject}
                />
            )}
            <NotificationContainer />
        </div>
    );
};

export default App;