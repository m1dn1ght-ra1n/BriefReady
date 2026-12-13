import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#66FCF1]/35 disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary:
      'bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] hover:text-[#0B0C10] shadow-[0_0_20px_rgba(102,252,241,0.16)]',
    secondary:
      'bg-[#1F2833] text-white hover:bg-[#273342] border border-[#232D3B]',
    outline:
      'bg-[#131A22] text-[#C5C6C7] border border-[#232D3B] hover:border-[#45A29E]/60 hover:text-white',
    ghost:
      'bg-transparent text-[#C5C6C7] hover:text-white hover:bg-white/5',
    danger:
      'bg-[#E27D7D]/15 text-[#E27D7D] border border-[#E27D7D]/40 hover:bg-[#E27D7D]/25',
    cyan:
      'bg-[#66FCF1] text-[#0B0C10] font-semibold hover:bg-[#45A29E] hover:text-[#0B0C10] shadow-[0_0_20px_rgba(102,252,241,0.2)]',
    darkOutline:
      'bg-[#131A22] text-[#C5C6C7] border border-white/15 hover:border-[#66FCF1]/40 hover:text-white',
    darkGhost:
      'bg-transparent text-[#C5C6C7] hover:text-white hover:bg-white/5',
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5',
    md: 'text-sm px-4 py-2.5',
    lg: 'text-sm px-5 py-2.5',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}
