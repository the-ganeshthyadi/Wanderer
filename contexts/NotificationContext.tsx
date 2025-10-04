import React, { createContext, useState, useContext, useCallback, useEffect } from 'react';
import { Notification, NotificationType } from '../types';

interface NotificationContextType {
  activeToasts: Notification[];
  notificationHistory: Notification[];
  addNotification: (message: string, type?: NotificationType, duration?: number) => void;
  removeToast: (id: string) => void;
  markHistoryAsRead: () => void;
  clearHistory: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const MAX_HISTORY_LENGTH = 50;

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeToasts, setActiveToasts] = useState<Notification[]>([]);
  
  const [notificationHistory, setNotificationHistory] = useState<Notification[]>(() => {
    try {
      const storedHistory = sessionStorage.getItem('notificationHistory');
      return storedHistory ? JSON.parse(storedHistory) : [];
    } catch (error) {
      console.warn('Could not parse notification history from sessionStorage:', error);
      return [];
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem('notificationHistory', JSON.stringify(notificationHistory));
    } catch (error) {
      console.error('Could not save notification history to sessionStorage:', error);
    }
  }, [notificationHistory]);

  const removeToast = useCallback((id: string) => {
    setActiveToasts(current => current.filter(n => n.id !== id));
  }, []);

  const addNotification = useCallback((message: string, type: NotificationType = 'info', duration: number = 5000) => {
    const newNotification: Notification = {
        id: `notif-${Date.now()}-${Math.random()}`,
        message,
        type,
        duration,
        read: false,
        timestamp: new Date().toISOString()
    };
    setActiveToasts(current => [...current, newNotification]);
    setNotificationHistory(current => [newNotification, ...current].slice(0, MAX_HISTORY_LENGTH));
  }, []);

  const markHistoryAsRead = useCallback(() => {
    setNotificationHistory(current => current.map(n => ({ ...n, read: true })));
  }, []);

  const clearHistory = useCallback(() => {
    setNotificationHistory([]);
  }, []);

  return (
    <NotificationContext.Provider value={{ activeToasts, notificationHistory, addNotification, removeToast, markHistoryAsRead, clearHistory }}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};