import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  ArrowRight,
  FolderOpen,
  AlertCircle,
  RefreshCw,
  FolderKanban,
  FileCheck2,
  HelpCircle,
  Gauge,
} from 'lucide-react';
import Button from '../components/Button';
import { SkeletonBlock } from '../components/Loading';
import { briefService } from '../services/briefService';
import { formatDate, getReadinessMeta, normalizeErrorMessage } from '../utils/formatters';

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await briefService.listRequests();
      setProjects(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(normalizeErrorMessage(err, 'Unable to load dashboard projects.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const totalProjects = projects.length;
  const completedBriefs = projects.filter(
    (p) =>
      p.has_brief ||
      p.brief_generated ||
      ['brief_generated', 'completed', 'ready', 'analyzed'].includes(
        String(p.status || '').toLowerCase()
      )
  ).length;

  const pendingClarifications = projects.reduce((sum, p) => {
    const count =
      p.pending_clarifications ??
      p.questions_count ??
      p.missing_count ??
      (String(p.status || '').toLowerCase().includes('clarif') ? 1 : 0);
    return sum + (Number(count) || 0);
  }, 0);

  const scoredProjects = projects.filter(
    (p) => p.readiness_score !== null && p.readiness_score !== undefined
  );
  const avgReadiness =
    scoredProjects.length > 0
      ? Math.round(
          scoredProjects.reduce((acc, p) => acc + Number(p.readiness_score || 0), 0) /
            scoredProjects.length
        )
      : null;

  const recentProjects = [...projects]
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, 5);

  const metricCards = [
    {
      label: 'Total Projects',
      value: totalProjects,
      icon: FolderKanban,
      accent: 'text-[#66FCF1] bg-[#66FCF1]/10 border-[#66FCF1]/25',
    },
    {
      label: 'Completed Briefs',
      value: completedBriefs,
      icon: FileCheck2,
      accent: 'text-[#66FCF1] bg-[#45A29E]/15 border-[#45A29E]/35',
    },
    {
      label: 'Pending Clarifications',
      value: pendingClarifications,
      icon: HelpCircle,
      accent: 'text-[#D1B17A] bg-[#D1B17A]/15 border-[#D1B17A]/35',
    },
    {
      label: 'Avg. Readiness Score',
      value: avgReadiness !== null ? `${avgReadiness}%` : '—',
      icon: Gauge,
      accent: 'text-[#66FCF1] bg-[#66FCF1]/10 border-[#66FCF1]/25',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#232D3B] pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Welcome back!
          </h1>
          <p className="mt-1 text-sm text-[#C5C6C7]">
            Let&apos;s turn your project ideas into clear plans.
          </p>
        </div>

        <Link to="/create">
          <Button>
            <FilePlus2 className="w-4 h-4" />
            Create New Brief
          </Button>
        </Link>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-[#E27D7D]/15 border border-[#E27D7D]/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-[#E27D7D]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadProjects}>
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* Four Equal-Width Metric Cards */}
      <section aria-label="Workspace Statistics">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <SkeletonBlock key={n} className="h-28" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {metricCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-[#131A22] border border-[#232D3B] rounded-xl p-5 shadow-soft flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#8B96A5]">{card.label}</p>
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center ${card.accent}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">
                    {card.value}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Start a New Requirement Analysis Banner */}
      <section className="rounded-xl bg-[#131A22] border border-[#66FCF1]/25 shadow-soft p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-[#66FCF1]/10 text-[#66FCF1] border border-[#66FCF1]/30">
            No-Guess Requirement Engine
          </span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Start a New Requirement Analysis
          </h2>
          <p className="text-sm text-[#C5C6C7] leading-relaxed">
            Paste a raw client email or discovery note. BriefReady will isolate confirmed facts,
            expose ambiguities, and prepare client clarification questions.
          </p>
        </div>
        <Link to="/create" className="shrink-0">
          <Button size="lg">
            Create New Brief
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </section>

      {/* Recent Projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recent Projects</h2>
          {projects.length > 0 && (
            <Link
              to="/projects"
              className="text-xs font-medium text-[#66FCF1] hover:text-[#45A29E] inline-flex items-center gap-1"
            >
              <span>View all projects</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <SkeletonBlock key={i} className="h-16" />
            ))}
          </div>
        ) : recentProjects.length === 0 ? (
          <div className="rounded-xl border border-[#232D3B] bg-[#131A22] p-12 text-center shadow-soft">
            <div className="w-12 h-12 rounded-full bg-[#66FCF1]/10 border border-[#66FCF1]/25 flex items-center justify-center mx-auto">
              <FolderOpen className="w-6 h-6 text-[#66FCF1]" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-white">No projects yet</h3>
            <p className="mt-1.5 text-sm text-[#C5C6C7] max-w-md mx-auto">
              Submit your first client request to analyse requirements, calculate readiness, and
              build a structured project brief.
            </p>
            <div className="mt-6">
              <Link to="/create">
                <Button size="sm">Create Your First Brief</Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-[#131A22] border border-[#232D3B] rounded-xl overflow-hidden divide-y divide-[#232D3B] shadow-soft">
            {recentProjects.map((project) => {
              const id = project.id || project.request_id;
              const readiness = getReadinessMeta(project.readiness_score);
              const statusLabel = project.status || 'Analysed';

              return (
                <div
                  key={id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#1F2833]/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-white truncate">
                      {project.title || `Project Request #${id}`}
                    </p>
                    <p className="text-xs text-[#8B96A5]">
                      Created {formatDate(project.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                    <span
                      className={`text-xs font-medium px-2.5 py-1 rounded-full ${readiness.bgClass} ${readiness.colorClass}`}
                    >
                      {project.readiness_score !== null && project.readiness_score !== undefined
                        ? `Readiness: ${project.readiness_score}%`
                        : readiness.label}
                    </span>

                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#1F2833] border border-[#232D3B] text-[#C5C6C7] capitalize">
                      {String(statusLabel).replace(/_/g, ' ')}
                    </span>

                    <Link to={`/projects/${id}/analysis`}>
                      <Button variant="outline" size="sm">
                        View
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
