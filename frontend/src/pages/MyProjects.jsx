import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  ArrowUpDown,
  FilePlus2,
  Trash2,
  FolderOpen,
  FileText,
  BarChart3,
  AlertCircle,
} from 'lucide-react';
import Button from '../components/Button';
import ConfirmDialog from '../components/ConfirmDialog';
import { SkeletonBlock } from '../components/Loading';
import { briefService } from '../services/briefService';
import { useToast } from '../context/ToastContext';
import { formatDate, getReadinessMeta, normalizeErrorMessage } from '../utils/formatters';

export default function MyProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const toast = useToast();

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await briefService.listRequests();
      setProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(normalizeErrorMessage(err, 'Unable to load your projects.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = query
      ? projects.filter((p) => {
          const title = String(p.title || `Project Request #${p.id || p.request_id}`).toLowerCase();
          const status = String(p.status || '').toLowerCase();
          return title.includes(query) || status.includes(query);
        })
      : [...projects];

    list.sort((a, b) => {
      const dateA = new Date(a.updated_at || a.created_at || 0).getTime();
      const dateB = new Date(b.updated_at || b.created_at || 0).getTime();
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    return list;
  }, [projects, searchQuery, sortOrder]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id || deleteTarget.request_id;
    setDeleting(true);
    try {
      await briefService.deleteRequest(targetId);
      setProjects((prev) => prev.filter((p) => (p.id || p.request_id) !== targetId));
      toast.success('Project deleted.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(normalizeErrorMessage(err, 'Failed to delete project.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-ivory-300 pb-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-charcoal-900">My Projects</h1>
          <p className="mt-1 text-sm text-charcoal-700">
            Access, review, and manage all your analysed requests and project briefs.
          </p>
        </div>

        <Link to="/create">
          <Button>
            <FilePlus2 className="w-4 h-4" />
            Create New Brief
          </Button>
        </Link>
      </div>

      {/* Search & Sort Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-charcoal-700/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects by title or status..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-ivory-100 border border-ivory-300 text-sm text-charcoal-900 placeholder:text-charcoal-700/50 focus:outline-none focus:bg-ivory-50 focus:border-taupe-500"
          />
        </div>

        <button
          type="button"
          onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-ivory-100 border border-ivory-300 text-xs font-medium text-charcoal-800 hover:bg-ivory-200 transition-colors"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-taupe-600" />
          <span>Sort: {sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-status-redBg border border-status-redBorder flex items-center gap-2.5 text-sm text-status-redText">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* List / Table */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <SkeletonBlock key={n} className="h-20" />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ivory-300 bg-ivory-100/60 p-14 text-center">
          <FolderOpen className="w-8 h-8 text-taupe-500 mx-auto" />
          <h3 className="mt-3 text-base font-semibold text-charcoal-900">
            {searchQuery ? 'No matching projects found' : 'No projects yet'}
          </h3>
          <p className="mt-1 text-sm text-charcoal-700 max-w-md mx-auto">
            {searchQuery
              ? 'Try adjusting your search keywords.'
              : 'Create your first project brief to start organising client requirements.'}
          </p>
          {!searchQuery && (
            <div className="mt-5">
              <Link to="/create">
                <Button size="sm">Create New Brief</Button>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-ivory-50 border border-ivory-300 rounded-xl overflow-hidden">
          <div className="hidden md:grid md:grid-cols-12 gap-4 px-6 py-3 bg-ivory-100 border-b border-ivory-300 text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            <div className="col-span-4">Project Title</div>
            <div className="col-span-2">Created</div>
            <div className="col-span-2">Last Updated</div>
            <div className="col-span-2">Readiness</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          <div className="divide-y divide-ivory-300">
            {filteredProjects.map((project) => {
              const id = project.id || project.request_id;
              const readiness = getReadinessMeta(project.readiness_score);

              return (
                <div
                  key={id}
                  className="p-5 md:px-6 md:py-4 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center hover:bg-ivory-100/60 transition-colors"
                >
                  <div className="md:col-span-4 min-w-0">
                    <p className="text-sm font-semibold text-charcoal-900 truncate">
                      {project.title || `Project Request #${id}`}
                    </p>
                    <span className="inline-block mt-1 text-[11px] font-medium px-2 py-0.5 rounded bg-ivory-200 text-charcoal-700 capitalize">
                      {String(project.status || 'analysed').replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="md:col-span-2 text-xs text-charcoal-700">
                    <span className="md:hidden font-medium">Created: </span>
                    {formatDate(project.created_at)}
                  </div>

                  <div className="md:col-span-2 text-xs text-charcoal-700">
                    <span className="md:hidden font-medium">Updated: </span>
                    {formatDate(project.updated_at || project.created_at)}
                  </div>

                  <div className="md:col-span-2">
                    <span
                      className={`inline-flex text-xs font-medium px-2.5 py-1 rounded-full ${readiness.bgClass} ${readiness.colorClass}`}
                    >
                      {project.readiness_score !== null && project.readiness_score !== undefined
                        ? `${project.readiness_score}%`
                        : 'Pending'}
                    </span>
                  </div>

                  <div className="md:col-span-2 flex items-center md:justify-end gap-2 pt-2 md:pt-0">
                    <Link to={`/projects/${id}/analysis`} title="View Analysis">
                      <Button variant="ghost" size="sm">
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span className="md:hidden lg:inline">Analysis</span>
                      </Button>
                    </Link>

                    <Link to={`/projects/${id}/brief`} title="View Brief">
                      <Button variant="outline" size="sm">
                        <FileText className="w-3.5 h-3.5" />
                        <span>Brief</span>
                      </Button>
                    </Link>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(project)}
                      className="p-2 rounded-lg text-charcoal-700/70 hover:text-status-redText hover:bg-status-redBg transition-colors"
                      title="Delete project"
                      aria-label="Delete project"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        description={`Are you sure you want to delete "${
          deleteTarget?.title || `Project #${deleteTarget?.id || deleteTarget?.request_id}`
        }"? This action cannot be undone.`}
        confirmLabel="Delete Project"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
