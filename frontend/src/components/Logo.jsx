import React from 'react';
import { FileCheck2 } from 'lucide-react';

export default function Logo({ size = 'md' }) {
  const iconBox = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-4.5 h-4.5';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} rounded-lg bg-[#66FCF1]/10 border border-[#66FCF1]/40 text-[#66FCF1] flex items-center justify-center`}
      >
        <FileCheck2 className={iconSize} strokeWidth={2} />
      </div>
      <span className={`${textSize} font-bold tracking-tight text-white`}>
        Brief<span className="text-[#66FCF1] font-semibold">Ready</span>
      </span>
    </div>
  );
}
