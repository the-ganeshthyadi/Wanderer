import React from 'react';
import { IconProps } from './IconProps';

export const PinIcon: React.FC<IconProps> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 3v4.586a1 1 0 0 0 .293.707l2.414 2.414a1 1 0 0 1 0 1.414l-8.5 8.5a1 1 0 0 1-1.414 0l-2.414-2.414a1 1 0 0 0-.707-.293H3" />
        <path d="M16 2l6 6" />
        <line x1="7" y1="17" x2="3" y2="21" />
    </svg>
);