import React from 'react';
import { ProjectIcon } from './icons/ProjectIcon';
import { ProfileIcon } from './icons/ProfileIcon';
import { DashboardIcon } from './icons/DashboardIcon';
import { TimeSeriesIcon } from './icons/TimeSeriesIcon';
import { CorrelationIcon } from './icons/CorrelationIcon';
import { CompareIcon } from './icons/CompareIcon';
import { GoalIcon } from './icons/GoalIcon';
import { JournalIcon } from './icons/JournalIcon';
import { ChevronLeftIcon } from './icons/ChevronLeftIcon';
import { ChevronRightIcon } from './icons/ChevronRightIcon';
import { GroupIcon } from './icons/GroupIcon';
import { ToolsIcon } from './icons/ToolsIcon';
import { WorkflowIcon } from './icons/WorkflowIcon';

export type Tool = 'datasets' | 'preprocessing' | 'profiler' | 'visualizer' | 'time-series' | 'correlation' | 'comparison' | 'goal' | 'journal' | 'workflow';

interface SidebarProps {
  onSelectTool: (tool: Tool) => void;
  onNavigateHome: () => void;
  selectedTool: Tool | null;
  hasActiveProject: boolean;
  isCollapsed: boolean;
  onToggle: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ onSelectTool, onNavigateHome, selectedTool, hasActiveProject, isCollapsed, onToggle }) => {
    
  const toolIsActive = (tool: Tool) => selectedTool === tool;

  const getToolItemClasses = (tool: Tool) => 
    `flex items-center rounded-md cursor-pointer transition-colors duration-200 relative group ${
      toolIsActive(tool)
        ? 'bg-brand-blue text-white'
        : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary'
    } ${
        isCollapsed
            ? 'w-12 h-12 justify-center mx-auto'
            : 'px-3 py-2'
    }`;

  const renderTooltip = (text: string) => (
    isCollapsed && (
      <span className="absolute left-full ml-4 px-2 py-1 text-sm bg-gray-800 text-white rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 border border-gray-700">
        {text}
      </span>
    )
  );

  const renderSectionHeader = (title: string) => (
    <div className={`pt-3 pb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider ${isCollapsed ? 'text-center px-0' : 'px-3'}`}>
      <span className={isCollapsed ? 'hidden' : 'block'}>{title}</span>
      {isCollapsed && <hr className="border-light-border dark:border-dark-border mt-2 w-1/2 mx-auto" />}
    </div>
  );

  return (
    <aside className={`fixed top-0 left-0 h-full bg-light-card dark:bg-dark-card flex flex-col border-r border-light-border dark:border-dark-border z-20 transition-all duration-300 ease-in-out ${isCollapsed ? 'w-20' : 'w-64'}`}>
      <div className="h-16 flex-shrink-0"></div>
      <nav className="p-4 flex flex-col space-y-1.5 min-h-0 overflow-y-auto overflow-x-hidden">
        {/*
        <div 
            onClick={onNavigateHome}
            className={`flex items-center rounded-md cursor-pointer transition-colors duration-200 text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary font-semibold relative group ${
                isCollapsed
                    ? 'w-12 h-12 justify-center mx-auto'
                    : 'px-3 py-2'
            }`}
        >
            <ProjectIcon className="w-5 h-5 shrink-0" />
            <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>All Projects</span>
            {renderTooltip('All Projects')}
        </div>
        */}

        {hasActiveProject && (
          <>
            {renderSectionHeader('Data Management')}
            <div onClick={() => onSelectTool('datasets')} className={getToolItemClasses('datasets')}>
              <GroupIcon className="w-5 h-5 shrink-0" />
              <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Datasets</span>
              {renderTooltip('Manage Datasets')}
            </div>
            <div onClick={() => onSelectTool('preprocessing')} className={getToolItemClasses('preprocessing')}>
              <ToolsIcon className="w-5 h-5 shrink-0" />
              <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Preprocessing</span>
              {renderTooltip('Preprocessing Tools')}
            </div>
            <div onClick={() => onSelectTool('workflow')} className={getToolItemClasses('workflow')}>
              <WorkflowIcon className="w-5 h-5 shrink-0" />
              <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Workflow</span>
              {renderTooltip('Workflow Builder')}
            </div>
            <div onClick={() => onSelectTool('profiler')} className={getToolItemClasses('profiler')}>
              <ProfileIcon className="w-5 h-5 shrink-0" />
              <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Data Profiler</span>
              {renderTooltip('Data Profiler')}
            </div>

            {renderSectionHeader('Analytics')}
            <div onClick={() => onSelectTool('visualizer')} className={getToolItemClasses('visualizer')}>
              <DashboardIcon className="w-5 h-5 shrink-0" />
              <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Visualizer</span>
              {renderTooltip('Visualizer')}
            </div>
            <div onClick={() => onSelectTool('time-series')} className={getToolItemClasses('time-series')}>
                <TimeSeriesIcon className="w-5 h-5 shrink-0" />
                <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Time-Series</span>
                {renderTooltip('Time-Series')}
            </div>
            <div onClick={() => onSelectTool('correlation')} className={getToolItemClasses('correlation')}>
                <CorrelationIcon className="w-5 h-5 shrink-0" />
                <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Correlation</span>
                {renderTooltip('Correlation')}
            </div>
            <div onClick={() => onSelectTool('comparison')} className={getToolItemClasses('comparison')}>
                <CompareIcon className="w-5 h-5 shrink-0" />
                <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Comparison</span>
                {renderTooltip('Comparison')}
            </div>
            
            {renderSectionHeader('Tracking')}
            <div onClick={() => onSelectTool('goal')} className={getToolItemClasses('goal')}>
                <GoalIcon className="w-5 h-5 shrink-0" />
                <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Goal Tracker</span>
                {renderTooltip('Goal Tracker')}
            </div>
            
            {renderSectionHeader('Collaboration')}
            <div onClick={() => onSelectTool('journal')} className={getToolItemClasses('journal')}>
                <JournalIcon className="w-5 h-5 shrink-0" />
                <span className={`transition-opacity ${isCollapsed ? 'opacity-0 w-0' : 'opacity-100 ml-3'}`}>Data Journal</span>
                {renderTooltip('Data Journal')}
            </div>
          </>
        )}
      </nav>
      <div className="p-4 border-t border-light-border dark:border-dark-border mt-auto">
          <button onClick={onToggle} className="w-full flex items-center justify-center p-2 rounded-md text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary hover:text-light-text-primary dark:hover:text-dark-text-primary transition-colors">
              {isCollapsed ? <ChevronRightIcon className="w-5 h-5" /> : <ChevronLeftIcon className="w-5 h-5" />}
          </button>
      </div>
    </aside>
  );
};

export default Sidebar;