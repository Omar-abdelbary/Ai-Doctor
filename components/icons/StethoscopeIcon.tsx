
import React from 'react';

const StethoscopeIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M4.8 2.3A.3.3 0 1 0 5 2a.3.3 0 0 0-.2.3"/>
    <path d="M18.8 2.3a.3.3 0 1 0 .3-.3.3.3 0 0 0-.3.3"/>
    <path d="M5 2.5V9a3 3 0 0 0 3 3h0a3 3 0 0 0 3-3V2.5"/>
    <path d="M19 2.5V9a3 3 0 0 1-3 3h0a3 3 0 0 1-3-3V2.5"/>
    <path d="M8 12v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-7"/>
    <path d="M12 21v-3"/>
    <circle cx="12" cy="15" r="3"/>
  </svg>
);

export default StethoscopeIcon;
