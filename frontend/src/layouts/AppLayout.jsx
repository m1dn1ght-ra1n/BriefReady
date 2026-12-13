import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import Logo from '../components/Logo';

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-[#0B0C10] text-[#C5C6C7]">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Header */}
        <header className="no-print lg:hidden h-14 px-4 bg-[#131A22] border-b border-[#232D3B] flex items-center justify-between sticky top-0 z-30">
          <Logo size="sm" />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-[#C5C6C7] hover:bg-[#1F2833] hover:text-white"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
