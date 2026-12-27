import React from 'react';
import type { PaymentStatus } from '../../types';
import { getStatusBarClass, getStatusLabel, getStatusTextClass } from '../../lib/format';

interface ProgressBarProps {
  progress: number;
  status: PaymentStatus;
  showLabel?: boolean;
  heightClass?: string;
}

export function ProgressBar({
  progress,
  status,
  showLabel = true,
  heightClass = 'h-1.5',
}: ProgressBarProps) {
  const clampedWidth = Math.max(0, Math.min(100, progress));
  const formattedPct =
    progress % 1 === 0 ? `${progress}%` : `${progress.toFixed(1)}%`;

  return (
    <div className="w-full space-y-1.5">
      {showLabel ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className={`font-medium ${getStatusTextClass(status)}`}>
            {getStatusLabel(status)}
          </span>
          <span className="font-mono tabular-nums text-[#CBD4CD]">
            {formattedPct}
          </span>
        </div>
      ) : null}
      <div className={`w-full overflow-hidden rounded-full bg-[#1C251E] ${heightClass}`}>
        <div
          className={`${heightClass} rounded-full transition-[width] duration-300 ease-out ${getStatusBarClass(status)}`}
          style={{ width: `${clampedWidth}%` }}
        />
      </div>
    </div>
  );
}
