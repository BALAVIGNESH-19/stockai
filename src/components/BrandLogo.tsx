import React from 'react';
import { motion } from 'motion/react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  animate?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ 
  size = 'md', 
  className = '', 
  animate = true 
}) => {
  // Dimensions based on size preset
  const dimensions = {
    xs: { box: 'w-6 h-6', svg: 24, strokeWidth: 2 },
    sm: { box: 'w-8 h-8', svg: 32, strokeWidth: 2.2 },
    md: { box: 'w-12 h-12', svg: 48, strokeWidth: 2.5 },
    lg: { box: 'w-16 h-16', svg: 64, strokeWidth: 3 },
    xl: { box: 'w-24 h-24', svg: 96, strokeWidth: 3.5 }
  }[size];

  const drawingTransition = animate ? {
    duration: 2.5,
    ease: "easeInOut",
    repeat: Infinity,
    repeatType: "reverse" as const
  } : undefined;

  return (
    <div className={`relative flex items-center justify-center ${dimensions.box} ${className} select-none group`}>
      {/* Absolute Ambient Background Glow Layer */}
      <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500/20 via-cyan-500/10 to-indigo-500/25 blur-xl rounded-full opacity-40 group-hover:opacity-80 transition-all duration-700" />
      
      {/* Hexagonal Outer Border Shield */}
      <svg
        width={dimensions.svg}
        height={dimensions.svg}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 filter drop-shadow-[0_0_12px_rgba(16,185,129,0.3)]"
      >
        <defs>
          <linearGradient id="cyberGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10b981" /> {/* Emerald-500 */}
            <stop offset="50%" stopColor="#06b6d4" /> {/* Cyan-500 */}
            <stop offset="100%" stopColor="#6366f1" /> {/* Indigo-500 */}
          </linearGradient>
          <linearGradient id="cyberGlow" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Dynamic Hexagonal Frame Grid pattern */}
        <path
          d="M50 5 L85 25 L85 75 L50 95 L15 75 L15 25 Z"
          fill="url(#cyberGlow)"
          stroke="url(#cyberGradient)"
          strokeWidth={dimensions.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-90 group-hover:stroke-emerald-400 group-hover:stroke-[3.5] transition-all duration-500"
          style={{ strokeDasharray: '300', strokeDashoffset: '0' }}
        />

        {/* S-Shape Stock Trend Pathway 📈 */}
        <motion.path
          d="M 68 28 
             C 52 14, 28 22, 32 38 
             C 34 48, 66 42, 68 56 
             C 70 70, 52 86, 32 72
             L 38 64
             C 48 74, 58 66, 56 58
             C 54 50, 32 54, 30 38
             C 28 22, 50 14, 64 24 
             Z"
          fill="url(#cyberGradient)"
          className="shadow-2xl"
          initial={animate ? { pathLength: 0.1, fillOpacity: 0.2 } : undefined}
          animate={animate ? { 
            pathLength: [0.85, 1, 0.85], 
            fillOpacity: [0.65, 0.95, 0.65],
            filter: ["drop-shadow(0 0 2px #10b981)", "drop-shadow(0 0 10px #06b6d4)", "drop-shadow(0 0 2px #6366f1)"]
          } : undefined}
          transition={{
            duration: 4,
            ease: "easeInOut",
            repeat: Infinity,
            repeatType: "reverse" as const
          }}
        />

        {/* Bullish Market Impulse Spike Line */}
        <motion.path
          d="M30 45 L50 25 L72 55 L58 75"
          stroke="#34d399"
          strokeWidth={dimensions.strokeWidth * 0.8}
          strokeLinecap="round"
          className="opacity-40"
          initial={animate ? { pathLength: 0 } : undefined}
          animate={animate ? { pathLength: [0, 1, 0] } : undefined}
          transition={{
            duration: 3.5,
            ease: "easeInOut",
            repeat: Infinity,
            delay: 1.2
          }}
        />

        {/* Orbit Node 1 (AI Pulse Point) */}
        <motion.circle
          cx="50"
          cy="95"
          r="4"
          fill="#10b981"
          animate={animate ? {
            scale: [1, 1.8, 1],
            opacity: [0.5, 1, 0.5],
            cy: [95, 5, 95]
          } : undefined}
          transition={{
            duration: 6,
            ease: "easeInOut",
            repeat: Infinity
          }}
        />

        {/* Orbit Node 2 (Alternate Pulse Point) */}
        <motion.circle
          cx="15"
          cy="25"
          r="3"
          fill="#6366f1"
          animate={animate ? {
            scale: [1, 2, 1],
            opacity: [0.4, 0.9, 0.4]
          } : undefined}
          transition={{
            duration: 2.4,
            ease: "easeInOut",
            repeat: Infinity
          }}
        />
      </svg>
    </div>
  );
};
