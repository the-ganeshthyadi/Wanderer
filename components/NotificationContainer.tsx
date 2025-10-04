import React, { useState, useEffect } from 'react';
import { useNotifications } from '../contexts/NotificationContext';
import { Notification as NotificationType } from '../types';
import { XIcon } from './icons/XIcon';

const CheckCircleIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const ExclamationCircleIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>;
const InformationCircleIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>;


const Notification: React.FC<{ notification: NotificationType; onDismiss: (id: string) => void; }> = ({ notification, onDismiss }) => {
    const [isExiting, setIsExiting] = useState(false);

    const handleDismiss = () => {
        setIsExiting(true);
        setTimeout(() => onDismiss(notification.id), 500); // Wait for animation to finish
    };

    useEffect(() => {
        const timer = setTimeout(handleDismiss, notification.duration || 5000);
        return () => clearTimeout(timer);
    }, [notification, onDismiss]);

    const typeDetails = {
        success: {
            classes: 'bg-green-600/90 border-green-500',
            icon: <CheckCircleIcon />,
        },
        error: {
            classes: 'bg-red-600/90 border-red-500',
            icon: <ExclamationCircleIcon />,
        },
        info: {
            classes: 'bg-sky-600/90 border-sky-500',
            icon: <InformationCircleIcon />,
        },
        warning: {
            classes: 'bg-amber-500/90 border-amber-400',
            icon: <ExclamationCircleIcon />,
        },
    };

    const details = typeDetails[notification.type];

    return (
        <div className={`w-full max-w-sm rounded-lg shadow-lg pointer-events-auto ring-1 ring-black ring-opacity-5 overflow-hidden backdrop-blur-md border ${details.classes} ${isExiting ? 'animate-fade-out-top-right' : 'animate-slide-in-top-right'}`}>
            <div className="p-4">
                <div className="flex items-start">
                    <div className="flex-shrink-0 text-white">
                        {details.icon}
                    </div>
                    <div className="ml-3 w-0 flex-1 pt-0.5">
                        <p className="text-sm font-medium text-white">{notification.message}</p>
                    </div>
                    <div className="ml-4 flex-shrink-0 flex">
                        <button onClick={handleDismiss} className="inline-flex text-gray-200 hover:text-white">
                            <span className="sr-only">Close</span>
                            <XIcon className="h-5 w-5" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const NotificationContainer: React.FC = () => {
  const { activeToasts, removeToast } = useNotifications();

  return (
    <div aria-live="assertive" className="fixed inset-0 flex flex-col items-end px-4 py-6 pointer-events-none sm:p-6 z-50 space-y-4">
        {activeToasts.map(notification => (
          <Notification key={notification.id} notification={notification} onDismiss={removeToast} />
        ))}
    </div>
  );
};

export default NotificationContainer;