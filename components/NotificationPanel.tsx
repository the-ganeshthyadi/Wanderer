import React from 'react';
import { Notification } from '../types';

const CheckCircleIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const ExclamationCircleIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>;
const InformationCircleIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>;

const ICONS = {
    success: <CheckCircleIcon />,
    error: <ExclamationCircleIcon />,
    warning: <ExclamationCircleIcon />,
    info: <InformationCircleIcon />,
};

const COLORS = {
    success: 'text-green-400',
    error: 'text-red-400',
    warning: 'text-amber-400',
    info: 'text-sky-400',
};

// Function to format time relative to now
const timeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
    const minutes = Math.round(seconds / 60);
    const hours = Math.round(minutes / 60);
    const days = Math.round(hours / 24);

    if (seconds < 60) return `${seconds}s ago`;
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
};

interface NotificationPanelProps {
    history: Notification[];
    onClear: () => void;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({ history, onClear }) => {
    return (
        <div className="absolute right-0 mt-2 w-80 bg-light-card dark:bg-dark-card border border-light-border dark:border-dark-border rounded-md shadow-lg z-20 animate-fade-in origin-top-right flex flex-col">
            <div className="p-3 border-b border-light-border dark:border-dark-border flex justify-between items-center">
                <h3 className="font-semibold text-light-text-primary dark:text-dark-text-primary">Notifications</h3>
                {history.length > 0 && (
                     <button onClick={onClear} className="text-sm text-brand-blue dark:text-brand-purple hover:underline">Clear All</button>
                )}
            </div>
            <div className="max-h-96 overflow-y-auto">
                {history.length === 0 ? (
                    <p className="text-center text-light-text-secondary dark:text-dark-text-secondary py-12 text-sm">No new notifications.</p>
                ) : (
                    <ul className="divide-y divide-light-border dark:divide-dark-border">
                        {history.map(notif => (
                            <li key={notif.id} className="p-3 flex items-start space-x-3 hover:bg-light-bg-secondary dark:hover:bg-dark-card-secondary">
                                <span className={`mt-0.5 ${COLORS[notif.type]}`}>{ICONS[notif.type]}</span>
                                <div className="flex-1">
                                    <p className="text-sm text-light-text-primary dark:text-dark-text-primary">{notif.message}</p>
                                    <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary mt-1">{timeAgo(notif.timestamp)}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default NotificationPanel;