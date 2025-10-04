import React from 'react';
import { IconProps } from './IconProps';

export const TableIcon: React.FC<IconProps> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v18" />
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 10h18" />
    </svg>
);