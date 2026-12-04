import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface AnimatedHamburgerIconProps {
  isOpen: boolean;
  className?: string;
}

export const AnimatedHamburgerIcon: React.FC<AnimatedHamburgerIconProps> = ({
  isOpen,
  className = 'h-5 w-5',
}) => {
  const prefersReducedMotion = useReducedMotion();

  const barTransition = prefersReducedMotion
    ? { duration: 0.01 }
    : { type: 'spring' as const, stiffness: 380, damping: 28, mass: 0.7 };

  const middleTransition = prefersReducedMotion
    ? { duration: 0.01 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex flex-col items-center justify-center ${className}`}
    >
      <motion.span
        initial={false}
        animate={
          isOpen
            ? { y: 0, rotate: 45, width: 18 }
            : { y: -5.5, rotate: 0, width: 18 }
        }
        transition={barTransition}
        className="absolute h-[2px] rounded-full bg-current origin-center"
      />
      <motion.span
        initial={false}
        animate={
          isOpen
            ? { opacity: 0, scaleX: 0, x: 6 }
            : { opacity: 1, scaleX: 1, x: 0 }
        }
        transition={middleTransition}
        className="absolute h-[2px] w-[14px] self-end right-[1px] rounded-full bg-[#079D8B] origin-right"
      />
      <motion.span
        initial={false}
        animate={
          isOpen
            ? { y: 0, rotate: -45, width: 18 }
            : { y: 5.5, rotate: 0, width: 18 }
        }
        transition={barTransition}
        className="absolute h-[2px] rounded-full bg-current origin-center"
      />
    </span>
  );
};
