import React from 'react';
import { ShieldCheck, Server } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { user } = useAuth();
  const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  return (
    <div className="max-w-2xl space-y-8">
      <div className="border-b border-ivory-300 pb-6">
        <h1 className="font-serif text-3xl font-semibold text-charcoal-900">Settings</h1>
        <p className="mt-1 text-sm text-charcoal-700">
          Workspace preferences and backend integration details.
        </p>
      </div>

      <section className="rounded-2xl bg-ivory-100 border border-ivory-300 p-6 space-y-4">
        <h2 className="text-base font-semibold text-charcoal-900">Account Session</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-charcoal-700">Username</p>
            <p className="mt-0.5 font-medium text-charcoal-900">
              {user?.username || 'briefready_demo'}
            </p>
          </div>
          <div>
            <p className="text-xs text-charcoal-700">Authentication Mode</p>
            <p className="mt-0.5 font-medium text-charcoal-900">
              Backend Session Validation (`/api/auth/me`)
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-ivory-100 border border-ivory-300 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-taupe-600" />
          <h2 className="text-base font-semibold text-charcoal-900">No-Guess Mode Policy</h2>
        </div>
        <p className="text-sm text-charcoal-700 leading-relaxed">
          Enforced across all analyses and generated briefs. Unverified or missing client details
          are automatically rendered as <strong className="text-charcoal-900">To be confirmed</strong>.
        </p>
      </section>

      <section className="rounded-2xl bg-ivory-100 border border-ivory-300 p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-5 h-5 text-taupe-600" />
          <h2 className="text-base font-semibold text-charcoal-900">Backend Connection</h2>
        </div>
        <p className="text-xs text-charcoal-700">
          Configured API Base URL:{' '}
          <code className="px-2 py-0.5 rounded bg-ivory-200 text-charcoal-900">{apiUrl}</code>
        </p>
      </section>
    </div>
  );
}
