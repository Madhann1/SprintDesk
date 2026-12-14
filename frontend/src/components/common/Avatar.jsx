import React from 'react';
import { getInitials } from '../../utils/formatDate';

const PALETTE = [
  'bg-indigo-100 text-indigo-700',
  'bg-sky-100 text-sky-700',
  'bg-emerald-100 text-emerald-700',
  'bg-violet-100 text-violet-700',
  'bg-amber-100 text-amber-700',
];

export default function Avatar({ name = '', size = 'md', className = '' }) {
  const idx = name
    ? name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % PALETTE.length
    : 0;

  const sizes = {
    sm: 'h-7 w-7 text-xs',
    md: 'h-9 w-9 text-xs',
    lg: 'h-12 w-12 text-base',
  };

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${PALETTE[idx]} ${
        sizes[size] || sizes.md
      } ${className}`}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
}
