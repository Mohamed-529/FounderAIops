import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'h-8 w-auto' }) => (
  <img
    src="/assets/founderops-logo.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className={`object-contain select-none shrink-0 drop-shadow-[0_1px_2px_rgba(15,23,42,0.34)] ${className}`}
  />
);
