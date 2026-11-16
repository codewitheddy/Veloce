/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RopenixLogo } from './RopenixLogo';

interface BrandPreloaderProps {
  fullScreen?: boolean;
  statusMessage?: string;
  className?: string;
}

export default function BrandPreloader({
  fullScreen = false,
  statusMessage = 'Curating collections...',
  className = '',
}: BrandPreloaderProps) {
  const containerClasses = fullScreen
    ? 'fixed inset-0 z-[99999] bg-white/95 dark:bg-slate-950/95 backdrop-blur-md flex items-center justify-center select-none'
    : 'w-full min-h-[50vh] flex flex-col items-center justify-center py-20 px-4 text-center select-none';

  return (
    <div
      role="status"
      aria-label="Loading catalog"
      className={`${containerClasses} ${className} transition-opacity duration-300 ease-out`}
    >
      <div className="relative flex flex-col items-center justify-center">
        {/* Subtle Ambient Radial Glow */}
        <div className="absolute -top-10 w-44 h-44 bg-indigo-500/10 dark:bg-indigo-400/10 rounded-full blur-2xl pointer-events-none animate-pulse" />

        {/* Brand Logo Icon with Smooth Pulse Animation */}
        <div className="relative z-10 animate-pulse transition-transform duration-700 ease-in-out mb-4">
          <RopenixLogo iconOnly={true} size="lg" />
        </div>

        {/* Sleek Horizontal Micro-Progress Bar */}
        <div className="w-36 h-0.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden relative mb-3">
          <div className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full w-2/3 animate-pulse" />
        </div>

        {/* Status Text (Zero-Bold Rule Compliant: font-normal only) */}
        <p className="text-[11px] font-mono font-normal tracking-wider text-slate-400 dark:text-slate-500 uppercase animate-pulse">
          {statusMessage}
        </p>
      </div>
    </div>
  );
}

