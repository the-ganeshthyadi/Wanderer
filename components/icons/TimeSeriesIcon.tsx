
import React from 'react';
import { IconProps } from './IconProps';

export const TimeSeriesIcon: React.FC<IconProps> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20v-6" />
        <path d="M4 8V4" />
        <path d="M9 20v-2" />
        <path d="M9 14V4" />
        <path d="M14 20v-4" />
        <path d="M14 12V4" />
        <path d="M19 20v-10" />
        <path d="M19 6V4" />
    </svg>
);
