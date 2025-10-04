import React from 'react';
import { Project } from '../types';
import Card from './Card';
import { ProjectIcon } from './icons/ProjectIcon';

interface ProjectsDashboardProps {
    projects: Project[];
    onSelectProject: (projectId: string) => void;
    onNewProject: () => void;
    onDeleteProject: (project: Project) => void;
}

const TrashIcon = ({ className, onClick }: { className?: string; onClick?: React.MouseEventHandler<SVGSVGElement> }) => (
    <svg onClick={onClick} className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
);


const ProjectsDashboard: React.FC<ProjectsDashboardProps> = ({ projects, onSelectProject, onNewProject, onDeleteProject }) => {
    
    const getDatasetCount = (project: Project): number => {
        // Fix: Calculate total datasets by summing the lengths of dataset arrays in each collection.
        return project.collections.reduce((acc, collection) => acc + collection.datasets.length, 0);
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-bold text-light-text-primary dark:text-dark-text-primary">Projects</h2>
                <button
                    onClick={onNewProject}
                    className="px-5 py-2 bg-brand-purple text-white font-semibold rounded-lg hover:bg-brand-purple-dark transition-colors duration-200"
                >
                    + New Project
                </button>
            </div>
            
            {projects.length === 0 ? (
                <Card>
                    <div className="text-center py-12">
                        <ProjectIcon className="w-16 h-16 mx-auto text-light-text-secondary dark:text-dark-text-secondary mb-4" />
                        <h3 className="text-xl font-semibold text-light-text-primary dark:text-dark-text-primary">No Projects Yet</h3>
                        <p className="text-light-text-secondary dark:text-dark-text-secondary mt-2">Click "New Project" to get started.</p>
                    </div>
                </Card>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {projects.map(project => (
                        <Card key={project.id} className="flex flex-col group relative">
                             <div className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                                <TrashIcon 
                                    className="w-5 h-5 text-light-text-secondary dark:text-dark-text-secondary hover:text-red-500 cursor-pointer" 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteProject(project);
                                    }} 
                                />
                            </div>
                            <div className="flex-grow cursor-pointer" onClick={() => onSelectProject(project.id)}>
                                <h3 className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary truncate mb-2">{project.name}</h3>
                                <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">{getDatasetCount(project)} dataset(s)</p>
                            </div>
                            <div className="mt-4 pt-4 border-t border-light-border dark:border-dark-border/50 text-xs text-light-text-secondary dark:text-dark-text-secondary cursor-pointer" onClick={() => onSelectProject(project.id)}>
                                Created on {new Date(project.createdAt).toLocaleDateString()}
                            </div>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ProjectsDashboard;