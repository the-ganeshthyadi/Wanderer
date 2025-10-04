
import React from 'react';
// Fix: Update import paths for icons to resolve from the root directory.
import { ProjectIcon } from './components/icons/ProjectIcon';
import { ProfileIcon } from './components/icons/ProfileIcon';
import { DashboardIcon } from './components/icons/DashboardIcon';
import { TimeSeriesIcon } from './components/icons/TimeSeriesIcon';
import { CorrelationIcon } from './components/icons/CorrelationIcon';
import { CompareIcon } from './components/icons/CompareIcon';
import { GoalIcon } from './components/icons/GoalIcon';
import { JournalIcon } from './components/icons/JournalIcon';

export type Tool = 'profiler' | 'visualizer' | 'time-series' | 'correlation' | 'comparison' | 'goal' | 'journal';

interface SidebarProps {
  onSelectTool: (tool: Tool) => void;
  onNavigateHome: () => void;
  selectedTool: Tool;
  hasActiveProject: boolean;
}

const Sidebar: React.FC<SidebarProps> = ({ onSelectTool, onNavigateHome, selectedTool, hasActiveProject }) => {
    
  const toolIsActive = (tool: Tool) => selectedTool === tool;

  const getToolItemClasses = (tool: Tool) => 
    `flex items-center space-x-3 px-3 py-2.5 rounded-md cursor-pointer transition-colors duration-200 ${
      toolIsActive(tool)
        ? 'bg-brand-purple text-white'
        : 'text-gray-400 hover:bg-zinc-800 hover:text-white'
    }`;

  return (
    <aside className="bg-dark-bg-secondary w-64 p-4 flex flex-col border-r border-dark-border shrink-0">
      <nav className="flex flex-col space-y-2">
        <div 
            onClick={onNavigateHome}
            className="flex items-center space-x-3 px-3 py-2.5 rounded-md cursor-pointer transition-colors duration-200 text-gray-300 hover:bg-zinc-800 hover:text-white font-semibold"
        >
            <ProjectIcon className="w-5 h-5" />
            <span>All Projects</span>
        </div>

        {hasActiveProject && (
          <>
            <div className="pt-4 pb-2 px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Analysis Tools
            </div>
            
            <div onClick={() => onSelectTool('profiler')} className={getToolItemClasses('profiler')}>
              <ProfileIcon className="w-5 h-5" />
              <span>Data Profiler</span>
            </div>
            <div onClick={() => onSelectTool('visualizer')} className={getToolItemClasses('visualizer')}>
              <DashboardIcon className="w-5 h-5" />
              <span>Visualizer</span>
            </div>
            <div onClick={() => onSelectTool('time-series')} className={getToolItemClasses('time-series')}>
                <TimeSeriesIcon className="w-5 h-5" />
                <span>Time-Series</span>
            </div>
            <div onClick={() => onSelectTool('correlation')} className={getToolItemClasses('correlation')}>
                <CorrelationIcon className="w-5 h-5" />
                <span>Correlation</span>
            </div>
            <div onClick={() => onSelectTool('comparison')} className={getToolItemClasses('comparison')}>
                <CompareIcon className="w-5 h-5" />
                <span>Comparison</span>
            </div>
            <div onClick={() => onSelectTool('goal')} className={getToolItemClasses('goal')}>
                <GoalIcon className="w-5 h-5" />
                <span>Goal Tracker</span>
            </div>
            <div onClick={() => onSelectTool('journal')} className={getToolItemClasses('journal')}>
                <JournalIcon className="w-5 h-5" />
                <span>Data Journal</span>
            </div>
          </>
        )}
      </nav>
    </aside>
  );
};

export default Sidebar;
