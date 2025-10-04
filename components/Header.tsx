import React, { useState, useEffect, useRef } from 'react';
import { Project } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useNotifications } from '../contexts/NotificationContext';
import { SunIcon } from './icons/SunIcon';
import { MoonIcon } from './icons/MoonIcon';
import { BellIcon } from './icons/BellIcon';
import NotificationPanel from './NotificationPanel';
import { ChevronDownIcon } from './icons/ChevronDownIcon';
import { EditIcon } from './icons/EditIcon';

interface HeaderProps {
  onSwitchWorkspace: () => void;
  activeProject: Project | null;
  projects: Project[];
  onSelectProject: (projectId: string) => void;
  onTriggerRename: () => void;
}

const Header: React.FC<HeaderProps> = ({ onSwitchWorkspace, activeProject, projects, onSelectProject, onTriggerRename }) => {
  const [isProfileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isNotificationPanelOpen, setNotificationPanelOpen] = useState(false);
  const [isSwitcherOpen, setSwitcherOpen] = useState(false);
  
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationPanelRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);

  const { theme, toggleTheme } = useTheme();
  const { notificationHistory, markHistoryAsRead, clearHistory } = useNotifications();

  const unreadCount = notificationHistory.filter(n => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
      if (notificationPanelRef.current && !notificationPanelRef.current.contains(event.target as Node)) {
        setNotificationPanelOpen(false);
      }
      if (switcherRef.current && !switcherRef.current.contains(event.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggleNotifications = () => {
    const shouldOpen = !isNotificationPanelOpen;
    setNotificationPanelOpen(shouldOpen);
    if (shouldOpen) {
      markHistoryAsRead();
    }
  };


  return (
    <header className="bg-light-card dark:bg-dark-card border-b border-light-border dark:border-dark-border px-6 h-16 flex justify-between items-center z-10 shrink-0">
      {/* Left: Logo */}
      <div className="flex-shrink-0">
        <h1 className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary tracking-wider">
          {'Wanderer'}
        </h1>
      </div>

      {/* Center: Project Name & Switcher */}
       <div className="flex-1 flex justify-center items-center px-4" ref={switcherRef}>
        {activeProject && (
          <div className="group relative">
            <button 
              onClick={() => setSwitcherOpen(prev => !prev)}
              className="flex items-center space-x-2 text-sm text-light-text-secondary dark:text-dark-text-secondary bg-light-bg-secondary dark:bg-dark-bg-secondary hover:bg-light-border dark:hover:bg-dark-border px-4 py-1.5 rounded-lg transition-colors"
            >
              <span className="font-semibold text-light-text-primary dark:text-dark-text-primary">{activeProject.name}</span>
              <ChevronDownIcon className={`w-4 h-4 transition-transform ${isSwitcherOpen ? 'rotate-180' : ''}`} />
            </button>
            <button onClick={onTriggerRename} className="absolute -right-8 top-1/2 -translate-y-1/2 p-1 rounded-full text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-border dark:hover:bg-dark-border opacity-0 group-hover:opacity-100 transition-opacity" title="Rename Project">
              <EditIcon className="w-4 h-4" />
            </button>

            {isSwitcherOpen && (
              <div className="absolute top-full mt-2 w-64 bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md shadow-lg z-20 py-1 animate-fade-in">
                <div className="px-3 py-2 text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary uppercase">Switch Project</div>
                <div className="max-h-60 overflow-y-auto">
                    {projects.filter(p => p.id !== activeProject.id).map(p => (
                    <a 
                        key={p.id} 
                        onClick={() => { onSelectProject(p.id); setSwitcherOpen(false); }} 
                        className="block px-3 py-2 text-sm text-light-text-primary dark:text-dark-text-primary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary cursor-pointer"
                    >
                        {p.name}
                    </a>
                    ))}
                </div>
                {projects.filter(p => p.id !== activeProject.id).length === 0 && (
                  <div className="px-3 py-2 text-sm text-light-text-secondary dark:text-dark-text-secondary">No other projects in this workspace.</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* Right: Controls */}
      <div className="flex items-center space-x-4 flex-shrink-0">
        <div className="relative" ref={notificationPanelRef}>
            <button 
              onClick={handleToggleNotifications}
              className="w-9 h-9 flex items-center justify-center rounded-full text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary relative transition-colors"
              aria-label="Toggle notifications"
            >
              <BellIcon className="w-5 h-5" />
              {unreadCount > 0 && (
                  <span className="absolute top-0 right-0 block h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-light-card dark:ring-dark-card" />
              )}
            </button>
            {isNotificationPanelOpen && (
                <NotificationPanel history={notificationHistory} onClear={clearHistory} />
            )}
        </div>
        <button 
          onClick={toggleTheme}
          className="w-9 h-9 flex items-center justify-center rounded-full text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary"
          aria-label="Toggle theme"
        >
          {theme === 'light' ? <MoonIcon className="w-5 h-5" /> : <SunIcon className="w-5 h-5" />}
        </button>
        <div className="relative" ref={profileMenuRef}>
          <button 
            onClick={() => setProfileMenuOpen(prev => !prev)}
            className="w-9 h-9 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center cursor-pointer hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
          >
            <span className="text-base font-bold text-light-text-primary dark:text-dark-text-primary">A</span>
          </button>

          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md shadow-lg z-20 py-1 animate-fade-in origin-top-right">
              <a href="#" className="block px-4 py-2 text-sm text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary transition-colors">Profile</a>
              <a href="#" className="block px-4 py-2 text-sm text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary transition-colors">Settings</a>
              <div className="border-t border-light-border dark:border-dark-border my-1"></div>
              <button 
                onClick={() => {
                  onSwitchWorkspace();
                  setProfileMenuOpen(false);
                }}
                className="block w-full text-left px-4 py-2 text-sm text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-bg-secondary dark:hover:bg-dark-bg-secondary transition-colors"
              >
                Switch Workspace
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;