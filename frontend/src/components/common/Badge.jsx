import React from 'react';
import {
  PRIORITY_BADGE_STYLES,
  ROLE_BADGE_STYLES,
  STATUS_BADGE_STYLES,
} from '../../utils/constants';

export function Badge({ label, variant = 'status', className = '' }) {
  let style = 'bg-slate-100 text-slate-700 border-slate-200';
  if (variant === 'status') {
    style = STATUS_BADGE_STYLES[label] || style;
  } else if (variant === 'priority') {
    style = PRIORITY_BADGE_STYLES[label] || style;
  } else if (variant === 'role') {
    style = ROLE_BADGE_STYLES[label] || style;
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style} ${className}`}
    >
      {label}
    </span>
  );
}
