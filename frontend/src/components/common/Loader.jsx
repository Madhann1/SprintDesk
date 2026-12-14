import React from 'react';
import { Loader2 } from 'lucide-react';

export function PageLoader({ message = 'Loading...' }) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 text-slate-500">
      <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm animate-pulse">
      <div className="h-3.5 w-24 rounded bg-slate-200 mb-3" />
      <div className="h-7 w-16 rounded bg-slate-200 mb-2" />
      <div className="h-3 w-32 rounded bg-slate-100" />
    </div>
  );
}

export function SkeletonRows({ rows = 4 }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-12 rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}
