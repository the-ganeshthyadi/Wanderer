
import React from 'react';
import { IconProps } from './IconProps';

export const CorrelationIcon: React.FC<IconProps> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="6" height="6" />
        <rect x="15" y="3" width="6" height="6" />
        <rect x="3" y="15" width="6" height="6" />
        <rect x="15" y="15" width="6" height="6" />
        <path d="M9 7.5h6" />
        <path d="M7.5 9v6" />
        <path d="M9 16.5h6" />
        <path d="M16.5 9v6" />
    </svg>
);
