import React from 'react';

interface BrandLogoProps {
  className?: string;
}

/**
 * Custom SS Translucent Ribbon Logo
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-10 h-10' }) => {
  return (
    <img
      src="/icon-192.png"
      alt="SS स्मार्ट पाठशाला लोगो"
      className={`${className} object-contain select-none`}
      draggable={false}
    />
  );
};
