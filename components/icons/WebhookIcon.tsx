import React from 'react';
import { IconProps } from './IconProps';

export const WebhookIcon: React.FC<IconProps> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 16.5V13c0-3.3-2.7-6-6-6v0c-3.3 0-6 2.7-6 6v3.5" />
        <path d="M12 13v8" />
        <circle cx="12" cy="6" r="3" />
    </svg>
);