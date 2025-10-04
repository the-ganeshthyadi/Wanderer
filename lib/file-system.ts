import { Project, Dataset, Version, Collection, Workspace } from '../types';

// These type definitions are for the File System Access API.
declare global {
    interface Window {
        showDirectoryPicker(): Promise<FileSystemDirectoryHandle>;
    }
    interface FileSystemHandlePermissionDescriptor {
        mode?: 'read' | 'readwrite';
    }
    interface FileSystemHandle {
        readonly kind: 'file' | 'directory';
        readonly name: string;
        isSameEntry(other: FileSystemHandle): Promise<boolean>;
        queryPermission(descriptor?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>;
        requestPermission(descriptor?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>;
    }
    interface FileSystemFileHandle extends FileSystemHandle {
        readonly kind: 'file';
        getFile(): Promise<File>;
        createWritable(options?: { keepExistingData?: boolean }): Promise<FileSystemWritableFileStream>;
    }
    interface FileSystemDirectoryHandle extends FileSystemHandle {
        readonly kind: 'directory';
        getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FileSystemDirectoryHandle>;
        getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle>;
        removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
        values(): AsyncIterableIterator<FileSystemDirectoryHandle | FileSystemFileHandle>;
    }
    interface FileSystemWritableFileStream extends WritableStream {}
    interface StorageManager {
        getDirectory(): Promise<FileSystemDirectoryHandle>;
    }
}


class OPFileSystem {
    private opfsRootHandle: FileSystemDirectoryHandle | null = null;
    private activeWorkspaceHandle: FileSystemDirectoryHandle | null = null;

    async initialize(): Promise<void> {
        if (this.opfsRootHandle) return;
        if (!navigator.storage || !navigator.storage.getDirectory) {
            throw new Error("Origin Private File System is not supported in this browser.");
        }
        this.opfsRootHandle = await navigator.storage.getDirectory();
    }

    async getWorkspaces(): Promise<Workspace[]> {
        if (!this.opfsRootHandle) throw new Error("File system not initialized.");
        const workspaces: Workspace[] = [];
        for await (const entry of this.opfsRootHandle.values()) {
            if (entry.kind === 'directory') {
                let createdAt: string | null = null;
                try {
                    const metaFileHandle = await entry.getFileHandle('workspace-meta.json');
                    const metaFile = await metaFileHandle.getFile();
                    const metaContent = JSON.parse(await metaFile.text());
                    createdAt = metaContent.createdAt || null;
                } catch (e) {
                    // Meta file doesn't exist, likely an older workspace.
                }
                workspaces.push({ name: entry.name, createdAt });
            }
        }
        return workspaces.sort((a,b) => a.name.localeCompare(b.name));
    }

    async createWorkspace(name: string): Promise<void> {
        if (!this.opfsRootHandle) throw new Error("File system not initialized.");
        if (!name.trim()) throw new Error("Workspace name cannot be empty.");
        
        for await (const entry of this.opfsRootHandle.values()) {
            if (entry.kind === 'directory' && entry.name.toLowerCase() === name.toLowerCase()) {
                 throw new Error(`Workspace "${name}" already exists.`);
            }
        }
        const newWorkspaceHandle = await this.opfsRootHandle.getDirectoryHandle(name, { create: true });
        
        // Create metadata file
        const metaFileHandle = await newWorkspaceHandle.getFileHandle('workspace-meta.json', { create: true });
        const writable = await metaFileHandle.createWritable();
        await writable.write(JSON.stringify({ createdAt: new Date().toISOString() }, null, 2));
        await writable.close();
    }
    
    async deleteWorkspace(name: string): Promise<void> {
        if (!this.opfsRootHandle) throw new Error("File system not initialized.");
        await this.opfsRootHandle.removeEntry(name, { recursive: true });
    }

    async renameWorkspace(oldName: string, newName: string): Promise<void> {
        if (!this.opfsRootHandle) throw new Error("File system not initialized.");
        const oldHandle = await this.opfsRootHandle.getDirectoryHandle(oldName);
        
        // This is a workaround as OPFS lacks a native rename. We copy then delete.
        const newHandle = await this.opfsRootHandle.getDirectoryHandle(newName, { create: true });
        await this._copyRecursive(oldHandle, newHandle);
        await this.opfsRootHandle.removeEntry(oldName, { recursive: true });
    }

    async exportWorkspace(name: string): Promise<void> {
        if (!this.opfsRootHandle) throw new Error("File system not initialized.");
        const workspaceHandle = await this.opfsRootHandle.getDirectoryHandle(name);

        const files: { path: string; content: string }[] = [];
        
        const traverse = async (dirHandle: FileSystemDirectoryHandle, currentPath: string) => {
            for await (const entry of dirHandle.values()) {
                const entryPath = currentPath ? `${currentPath}/${entry.name}` : entry.name;
                if (entry.kind === 'file') {
                    const file = await entry.getFile();
                    const content = await this.fileToBase64(file);
                    files.push({ path: entryPath, content });
                } else {
                    await traverse(entry, entryPath);
                }
            }
        };

        await traverse(workspaceHandle, '');
        
        const exportData = {
            workspaceName: name,
            version: '1.0',
            files,
        };
        
        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${name}.daiw`; // Data Insights AI Workspace
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
    }
    
    async importWorkspace(file: File): Promise<void> {
        if (!this.opfsRootHandle) throw new Error("File system not initialized.");
        if (!file.name.endsWith('.daiw')) throw new Error("Invalid file type. Please select a .daiw file.");
        
        const content = await file.text();
        const data = JSON.parse(content);

        let workspaceName = data.workspaceName;
        const existingWorkspaces = await this.getWorkspaces();
        let i = 1;
        while (existingWorkspaces.some(w => w.name.toLowerCase() === workspaceName.toLowerCase())) {
            workspaceName = `${data.workspaceName} (${i++})`;
        }
        
        const workspaceHandle = await this.opfsRootHandle.getDirectoryHandle(workspaceName, { create: true });

        for (const fileData of data.files) {
            const parts = fileData.path.split('/');
            const fileName = parts.pop();
            if (!fileName) continue;

            let currentDir = workspaceHandle;
            
            for (const part of parts) {
                currentDir = await currentDir.getDirectoryHandle(part, { create: true });
            }
            
            const fileHandle = await currentDir.getFileHandle(fileName, { create: true });
            const writable = await fileHandle.createWritable();
            
            const response = await fetch(`data:application/octet-stream;base64,${fileData.content}`);
            const blob = await response.blob();
            await writable.write(blob);
            await writable.close();
        }
    }

    private fileToBase64(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const result = reader.result as string;
                resolve(result.split(',')[1]);
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }


    async setActiveWorkspace(name: string): Promise<boolean> {
        if (!this.opfsRootHandle) throw new Error("File system not initialized.");
        try {
            this.activeWorkspaceHandle = await this.opfsRootHandle.getDirectoryHandle(name);
            return true;
        } catch (e) {
            console.error(`Workspace '${name}' not found.`, e);
            this.activeWorkspaceHandle = null;
            return false;
        }
    }

    clearActiveWorkspace(): void {
        this.activeWorkspaceHandle = null;
    }
    
    isInitialized(): boolean {
        return this.activeWorkspaceHandle !== null;
    }

    private async _getHandleForPath(path: string, options: { create?: 'file' | 'directory', parent?: FileSystemDirectoryHandle } = {}): Promise<FileSystemHandle | null> {
        const root = options.parent || this.activeWorkspaceHandle;
        if (!root) throw new Error("No active workspace selected.");

        const parts = path.split('/').filter(p => p);
        let currentHandle: FileSystemDirectoryHandle = root;

        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            const isLastPart = i === parts.length - 1;

            try {
                if (isLastPart) {
                    if (options.create === 'file') {
                        return await currentHandle.getFileHandle(part, { create: true });
                    }
                    if (options.create === 'directory') {
                        return await currentHandle.getDirectoryHandle(part, { create: true });
                    }
                    try {
                        return await currentHandle.getFileHandle(part);
                    } catch (e) {
                         return await currentHandle.getDirectoryHandle(part);
                    }
                } else {
                     currentHandle = await currentHandle.getDirectoryHandle(part, { create: (options.create === 'directory') });
                }
            } catch (err) {
                 if (err instanceof DOMException && err.name === 'NotFoundError') {
                    return null;
                }
                throw err;
            }
        }
        return currentHandle;
    }

    private async _getParentHandle(path: string): Promise<{ parent: FileSystemDirectoryHandle; name: string }> {
        if (!this.activeWorkspaceHandle) throw new Error("No active workspace selected.");

        const parts = path.split('/').filter(Boolean);
        const name = parts.pop();
        if (!name) throw new Error(`Invalid path: ${path}`);
        
        let parent = this.activeWorkspaceHandle;
        if (parts.length > 0) {
            const parentPath = parts.join('/');
            const handle = await this._getHandleForPath(parentPath);
            if (!handle || handle.kind !== 'directory') throw new Error(`Parent directory not found for path: ${path}`);
            parent = handle as FileSystemDirectoryHandle;
        }
        
        return { parent, name };
    }

    async exists(path: string): Promise<boolean> {
        return this._getHandleForPath(path).then(h => h !== null);
    }

    async mkdir(path: string): Promise<void> {
        await this._getHandleForPath(path, { create: 'directory' });
    }

    async writeFile(path: string, content: string): Promise<void> {
        const fileHandle = await this._getHandleForPath(path, { create: 'file' }) as FileSystemFileHandle;
        if (!fileHandle) throw new Error(`Could not create or get file handle for ${path}`);
        const writable = await fileHandle.createWritable();
        await writable.write(content);
        await writable.close();
    }

    async readFile(path: string): Promise<string> {
        const fileHandle = await this._getHandleForPath(path) as FileSystemFileHandle;
        if (!fileHandle || fileHandle.kind !== 'file') throw new Error(`File not found at path: ${path}`);
        const file = await fileHandle.getFile();
        return await file.text();
    }

    async readDir(path: string): Promise<string[]> {
        const dirHandle = path ? await this._getHandleForPath(path) as FileSystemDirectoryHandle : this.activeWorkspaceHandle;
        if (!dirHandle) throw new Error(`Directory not found at path: ${path}`);
        
        const entries: string[] = [];
        for await (const entry of dirHandle.values()) {
            entries.push(entry.name);
        }
        return entries;
    }
    
    private async _copyRecursive(srcHandle: FileSystemDirectoryHandle, destHandle: FileSystemDirectoryHandle): Promise<void> {
        for await (const entry of srcHandle.values()) {
            if (entry.kind === 'file') {
                const srcFile = await entry.getFile();
                const destFileHandle = await destHandle.getFileHandle(entry.name, { create: true });
                const writable = await destFileHandle.createWritable();
                await writable.write(srcFile);
                await writable.close();
            } else if (entry.kind === 'directory') {
                const newDestDir = await destHandle.getDirectoryHandle(entry.name, { create: true });
                await this._copyRecursive(entry as FileSystemDirectoryHandle, newDestDir);
            }
        }
    }
    
    async rename(oldPath: string, newPath: string): Promise<void> {
        const oldHandle = await this._getHandleForPath(oldPath);
        if (!oldHandle) throw new Error(`Source path not found: ${oldPath}`);

        const { parent: newParentHandle, name: newName } = await this._getParentHandle(newPath);

        if (oldHandle.kind === 'file') {
            const file = await (oldHandle as FileSystemFileHandle).getFile();
            const newFileHandle = await newParentHandle.getFileHandle(newName, { create: true });
            const writable = await newFileHandle.createWritable();
            await writable.write(file);
            await writable.close();
        } else {
            const newDirHandle = await newParentHandle.getDirectoryHandle(newName, { create: true });
            await this._copyRecursive(oldHandle as FileSystemDirectoryHandle, newDirHandle);
        }
        
        const { parent: oldParentHandle, name: oldName } = await this._getParentHandle(oldPath);
        await oldParentHandle.removeEntry(oldName, { recursive: true });
    }

    async delete(path: string): Promise<void> {
        if (!this.activeWorkspaceHandle) throw new Error("No active workspace selected.");
        try {
            const { parent, name } = await this._getParentHandle(path);
            await parent.removeEntry(name, { recursive: true });
        } catch (err) {
            if (err instanceof DOMException && err.name === 'NotFoundError') {
                console.warn(`Attempted to delete non-existent path: ${path}`);
                return; // Don't throw if it's already gone
            }
            console.error(`Failed to delete '${path}':`, err);
            throw err;
        }
    }

    async deleteProject(projectName: string): Promise<void> {
        if (!this.activeWorkspaceHandle) throw new Error("No active workspace selected.");
        try {
            await this.activeWorkspaceHandle.removeEntry(projectName, { recursive: true });
        } catch (err) {
            console.error(`Failed to delete project '${projectName}':`, err);
            throw err;
        }
    }

    async createCollection(projectName: string, collectionName: string): Promise<void> {
        const metaPath = `${projectName}/metadata.json`;
        if (!(await this.exists(metaPath))) {
            throw new Error("Project metadata not found.");
        }
        const metadata = JSON.parse(await this.readFile(metaPath));
        if (!metadata.collections) {
            metadata.collections = [];
        }
        if (metadata.collections.some((c: Collection) => c.name === collectionName)) {
            throw new Error(`Collection '${collectionName}' already exists.`);
        }
        metadata.collections.push({
            id: `col-${Date.now()}`,
            name: collectionName,
            datasets: []
        });
        await this.writeFile(metaPath, JSON.stringify(metadata, null, 2));
    }


    async loadProjects(): Promise<Project[]> {
        if (!this.activeWorkspaceHandle) return [];
        const projectDirs = await this.readDir('');
        const projects: Project[] = [];

        for (const projName of projectDirs) {
            if (projName === 'workspace-meta.json') {
                continue;
            }
            try {
                if (!(await this.exists(`${projName}/metadata.json`))) continue;

                const projMetaStr = await this.readFile(`${projName}/metadata.json`);
                const project: Project = JSON.parse(projMetaStr);
                
                if (!project.collections) {
                    project.collections = [];
                }

                const allDatasets: Dataset[] = [];
                const datasetDirs = (await this.readDir(projName)).filter(d => d !== 'metadata.json');

                for (const datasetName of datasetDirs) {
                    try {
                        if (!(await this.exists(`${projName}/${datasetName}/metadata.json`))) continue;

                        const datasetMetaStr = await this.readFile(`${projName}/${datasetName}/metadata.json`);
                        const dataset: Dataset = JSON.parse(datasetMetaStr);
                        
                        allDatasets.push(dataset);
                    } catch (e) {
                         console.error(`Skipping corrupted dataset directory: ${datasetName}`, e);
                    }
                }

                const datasetsById = new Map(allDatasets.map(d => [d.id, d]));
                const datasetsInCollections = new Set<string>();

                project.collections.forEach(c => {
                    c.datasets = (c.datasets as any[])
                        .map(d => typeof d === 'string' ? datasetsById.get(d) : datasetsById.get(d.id))
                        .filter(Boolean) as Dataset[];
                    c.datasets.forEach(d => datasetsInCollections.add(d.id));
                });
                
                const ungroupedDatasets = allDatasets.filter(d => !datasetsInCollections.has(d.id));

                if (ungroupedDatasets.length > 0) {
                    let ungroupedCollection = project.collections.find(c => c.name === 'Ungrouped');
                    if (ungroupedCollection) {
                        ungroupedCollection.datasets.push(...ungroupedDatasets);
                    } else {
                        project.collections.push({
                            id: `col-ungrouped-${project.id}`,
                            name: 'Ungrouped',
                            datasets: ungroupedDatasets,
                        });
                    }
                }
                
                projects.push(project);

            } catch (e) {
                console.error(`Skipping corrupted project directory: ${projName}`, e);
            }
        }
        return projects.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
}

export const fs = new OPFileSystem();