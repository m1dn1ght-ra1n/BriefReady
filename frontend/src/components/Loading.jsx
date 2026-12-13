import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Loading({ fullScreen = false, message = 'Loading...' }) {
  if (fullScreen) {
    return (
      <div className="min-h-screen bg-[#0B0C10] flex flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="w-7 h-7 text-[#66FCF1] animate-spin" />
        <p className="text-sm text-[#C5C6C7] font-medium">{message}</p>
      </div>
    );
  }

  return (
    <div className="py-14 flex flex-col items-center justify-center gap-3 text-center">
      <Loader2 className="w-6 h-6 text-[#66FCF1] animate-spin" />
      <p className="text-sm text-[#C5C6C7]">{message}</p>
    </div>
  );
}

export function SkeletonBlock({ className = 'h-24 w-full' }) {
  return <div className={`animate-pulse rounded-lg bg-[#1F2833] ${className}`} />;
}
