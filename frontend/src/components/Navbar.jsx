import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from './Logo';
import Button from './Button';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated } = useAuth();

  const navLinks = [
    { label: 'Home', href: '#home' },
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'About', href: '#about' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#0B0C10]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" aria-label="BriefReady Home">
          <Logo dark />
        </Link>

        {/* Center Navigation Links */}
        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-[#C5C6C7] hover:text-white transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-3">
          <Link to={isAuthenticated ? '/dashboard' : '/login'}>
            <Button variant="darkGhost" size="sm">
              Open Dashboard
            </Button>
          </Link>
          <Link to={isAuthenticated ? '/create' : '/login'}>
            <Button variant="cyan" size="sm">
              Start Free
            </Button>
          </Link>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-lg text-[#C5C6C7] hover:bg-white/5 hover:text-white"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#131A22] border-b border-white/10 px-4 pt-3 pb-5 space-y-2">
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-sm font-medium text-[#C5C6C7] hover:text-white"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              onClick={() => setMobileOpen(false)}
            >
              <Button variant="darkOutline" className="w-full">
                Open Dashboard
              </Button>
            </Link>
            <Link
              to={isAuthenticated ? '/create' : '/login'}
              onClick={() => setMobileOpen(false)}
            >
              <Button variant="cyan" className="w-full">
                Start Free
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
