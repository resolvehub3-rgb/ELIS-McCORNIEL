import React from 'react';

interface AnimatedHamburgerIconProps {
  isOpen: boolean;
  className?: string;
}

export const AnimatedHamburgerIcon: React.FC<AnimatedHamburgerIconProps> = ({
  isOpen,
  className = 'h-5 w-5',
}) => (
  <span
    aria-hidden="true"
    className={`relative inline-flex flex-col items-center justify-center ${className}`}
  >
    <span
      className={`absolute h-[2px] w-[18px] rounded-full bg-current origin-center transition-transform duration-200 ease-out will-change-transform ${
        isOpen ? 'translate-y-0 rotate-45' : '-translate-y-[5.5px] rotate-0'
      }`}
    />
    <span
      className={`absolute h-[2px] w-[14px] self-end right-[1px] rounded-full bg-[#079D8B] origin-right transition-[opacity,transform] duration-150 ease-out will-change-transform ${
        isOpen ? 'opacity-0 scale-x-0 translate-x-1.5' : 'opacity-100 scale-x-100 translate-x-0'
      }`}
    />
    <span
      className={`absolute h-[2px] w-[18px] rounded-full bg-current origin-center transition-transform duration-200 ease-out will-change-transform ${
        isOpen ? 'translate-y-0 -rotate-45' : 'translate-y-[5.5px] rotate-0'
      }`}
    />
  </span>
);
