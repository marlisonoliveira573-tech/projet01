import React from 'react';
import { LucideProps } from 'lucide-react';

export function HelmetIcon(props: LucideProps) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={props.size || 24} 
      height={props.size || 24} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth={props.strokeWidth || 2} 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={props.className}
      {...props}
    >
      <path d="M22 12A10 10 0 0 0 2 12v4a6 6 0 0 0 6 6h4a10 10 0 0 0 10-10Z" />
      <path d="M21.5 9H13a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h8.1" />
      <circle cx="7" cy="14" r="2" />
    </svg>
  );
}
