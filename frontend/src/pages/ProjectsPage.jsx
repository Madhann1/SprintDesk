import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Edit3,
  FolderKanban,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { projectApi } from '../api/projectApi';
import { userApi } from '../api/userApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PROJECT_STATUSES } from '../utils/constants';
import { formatDate, toInputDate } from '../utils/formatDate';
import { Badge } from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import { SkeletonCard } from '../components/common/Loader';
import { Button, FormInput, FormSelect, FormTextarea } from '../components/common/FormFields';

export default function ProjectsPage() {
  const { user, isAdmin, isManagerOrAdmin } = useAuth();
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    sort: '-createdAt',
    page: 1,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    status: 'Planning',
    startDate: '',
    dueDate: '',
    manager: '',
    members: [],
  });
  const [formErrors, setFormErrors] = useState({});

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await projectApi.getAll({
        search: filters.search || undefined,
        status: filters.status || undefined,
        sort: filters.sort,
        page: filters.page,
        limit: 9,
      });
      setProjects(res.data?.projects || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load projects.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (!isManagerOrAdmin) return;
    userApi
      .getAll({ limit: 100, isActive: 'true' })
      .then((res) => setUsers(res.data?.users || []))
      .catch(() => {});
  }, [isManagerOrAdmin]);

  const canManage = (project) =>
    isAdmin || (isManagerOrAdmin && project.manager?._id === user?._id);

  const openCreateModal = () => {
    setEditingProject(null);
    const today = new Date().toISOString().split('T')[0];
    setFormData({
      name: '',
      description: '',
      status: 'Planning',
      startDate: today,
      dueDate: '',
      manager: user?._id || '',
      members: user?._id ? [user._id] : [],
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (project) => {
    setEditingProject(project);
    setFormData({
      name: project.name || '',
      description: project.description || '',
      status: project.status || 'Planning',
      startDate: toInputDate(project.startDate),
      dueDate: toInputDate(project.dueDate),
      manager: project.manager?._id || '',
      members: (project.members || []).map((m) => m._id || m),
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const toggleMember = (memberId) => {
    setFormData((prev) => {
      const exists = prev.members.includes(memberId);
      return {
        ...prev,
        members: exists
          ? prev.members.filter((id) => id !== memberId)
          : [...prev.members, memberId],
      };
    });
  };

  const validateForm = () => {
    const next = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      next.name = 'Project name must be at least 2 characters.';
    }
    if (!formData.description.trim()) {
      next.description = 'Description is required.';
    }
    if (!formData.startDate) {
      next.startDate = 'Start date is required.';
    }
    if (!formData.dueDate) {
      next.dueDate = 'Due date is required.';
    } else if (formData.startDate && new Date(formData.dueDate) < new Date(formData.startDate)) {
      next.dueDate = 'Due date must be on or after start date.';
    }
    setFormErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        status: formData.status,
        startDate: formData.startDate,
        dueDate: formData.dueDate,
        members: formData.members,
      };
      if (isAdmin && formData.manager) {
        payload.manager = formData.manager;
      }

      if (editingProject) {
        await projectApi.update(editingProject._id, payload);
        toast.success('Project updated successfully.');
      } else {
        await projectApi.create(payload);
        toast.success('Project created successfully.');
      }
      setModalOpen(false);
      fetchProjects();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save project.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await projectApi.remove(deleteTarget._id);
      toast.success('Project deleted successfully.');
      setDeleteTarget(null);
      fetchProjects();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete project.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Projects</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Track milestones, team assignments, and task completion across projects.
          </p>
        </div>

        {isManagerOrAdmin && (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <FormInput
          placeholder="Search projects..."
          icon={Search}
          value={filters.search}
          onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
        />
        <FormSelect
          placeholder="All statuses"
          options={PROJECT_STATUSES}
          value={filters.status}
          onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))}
        />
        <FormSelect
          options={[
            { value: '-createdAt', label: 'Newest first' },
            { value: 'dueDate', label: 'Due date (soonest)' },
            { value: 'name', label: 'Name (A–Z)' },
          ]}
          value={filters.sort}
          onChange={(e) => setFilters((prev) => ({ ...prev, sort: e.target.value, page: 1 }))}
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description={
            isManagerOrAdmin
              ? 'Create your first project to organize tasks and collaborate with your team.'
              : 'You have not been added to any projects matching these filters yet.'
          }
          action={
            isManagerOrAdmin && (
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Create Project
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => {
              const totalTasks = project.taskStats?.totalTasks || 0;
              const completedTasks = project.taskStats?.completedTasks || 0;
              const pct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

              return (
                <div
                  key={project._id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-indigo-200 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/projects/${project._id}`}
                        className="text-base font-semibold text-slate-900 hover:text-indigo-600 line-clamp-1"
                      >
                        {project.name}
                      </Link>
                      <Badge label={project.status} variant="status" />
                    </div>
                    <p className="mt-2 text-sm text-slate-500 line-clamp-2">
                      {project.description}
                    </p>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                        <span>Progress</span>
                        <span>
                          {pct}% ({completedTasks}/{totalTasks})
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={project.manager?.name} size="sm" />
                        <span className="truncate font-medium text-slate-700">
                          {project.manager?.name || 'Manager'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Users className="h-3.5 w-3.5" />
                        {project.members?.length || 0}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5" />
                        Due {formatDate(project.dueDate)}
                      </span>

                      <div className="flex items-center gap-1">
                        <Link
                          to={`/projects/${project._id}`}
                          className="rounded-lg px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                        >
                          Open
                        </Link>
                        {canManage(project) && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(project)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              aria-label="Edit project"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(project)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Delete project"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
            />
          </div>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProject ? 'Edit Project' : 'Create New Project'}
        subtitle="Configure project timeline, manager, and team members."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput
            label="Project name"
            name="name"
            placeholder="e.g., Frigga Cloud Portal v2"
            value={formData.name}
            onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
            error={formErrors.name}
          />

          <FormTextarea
            label="Description"
            name="description"
            rows={3}
            placeholder="Describe project objectives and deliverables..."
            value={formData.description}
            onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
            error={formErrors.description}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormSelect
              label="Status"
              name="status"
              options={PROJECT_STATUSES}
              value={formData.status}
              onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
            />
            <FormInput
              label="Start date"
              name="startDate"
              type="date"
              value={formData.startDate}
              onChange={(e) => setFormData((p) => ({ ...p, startDate: e.target.value }))}
              error={formErrors.startDate}
            />
            <FormInput
              label="Due date"
              name="dueDate"
              type="date"
              value={formData.dueDate}
              onChange={(e) => setFormData((p) => ({ ...p, dueDate: e.target.value }))}
              error={formErrors.dueDate}
            />
          </div>

          {isAdmin && (
            <FormSelect
              label="Project Manager"
              name="manager"
              options={users
                .filter((u) => u.role === 'Admin' || u.role === 'Project Manager')
                .map((u) => ({ value: u._id, label: `${u.name} (${u.role})` }))}
              value={formData.manager}
              onChange={(e) => setFormData((p) => ({ ...p, manager: e.target.value }))}
            />
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Team Members
            </label>
            <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 p-2.5 space-y-1.5">
              {users.map((u) => (
                <label
                  key={u._id}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-sm hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={formData.members.includes(u._id)}
                      onChange={() => toggleMember(u._id)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-medium text-slate-800">{u.name}</span>
                    <span className="text-xs text-slate-400">{u.email}</span>
                  </div>
                  <Badge label={u.role} variant="role" />
                </label>
              ))}
              {users.length === 0 && (
                <p className="text-xs text-slate-500 px-2 py-1">No users loaded.</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingProject ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Project"
        message={`Delete "${deleteTarget?.name}"? All tasks and bugs under this project will also be permanently deleted.`}
        confirmLabel="Delete Project"
      />
    </div>
  );
}
