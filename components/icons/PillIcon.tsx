import React from 'react';

const PillIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M8.5 8.5v7h7v-7Z" />
    <path d="M8.5 2a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13v0Z" />
    <path d="m15.5 15.5 2.5 2.5" />
    <path d="m2 8.5 2.5 2.5" />
    <path d="M15.5 2 13 4.5" />
    <path d="m4.5 13 2.5-2.5" />
  </svg>
);

export default PillIcon;
