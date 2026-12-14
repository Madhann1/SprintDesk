import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bug, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { bugApi } from '../api/bugApi';
import { projectApi } from '../api/projectApi';
import { userApi } from '../api/userApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BUG_SEVERITIES, BUG_STATUSES } from '../utils/constants';
import { formatDate } from '../utils/formatDate';
import { Badge } from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { Button, FormInput, FormSelect, FormTextarea } from '../components/common/FormFields';

export default function BugTrackerPage() {
  const { user, isAdmin, isManagerOrAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [bugs, setBugs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    project: '',
    severity: '',
    status: '',
    page: 1,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBug, setEditingBug] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    project: '',
    severity: 'Medium',
    status: 'Open',
    assignedTo: '',
  });

  const fetchBugs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bugApi.getAll({
        search: filters.search || undefined,
        project: filters.project || undefined,
        severity: filters.severity || undefined,
        status: filters.status || undefined,
        page: filters.page,
        limit: 12,
      });
      setBugs(res.data?.bugs || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load bug reports.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchBugs();
  }, [fetchBugs]);

  useEffect(() => {
    projectApi
      .getAll({ limit: 100 })
      .then((res) => setProjects(res.data?.projects || []))
      .catch(() => {});

    if (isManagerOrAdmin) {
      userApi
        .getAll({ limit: 100, isActive: 'true' })
        .then((res) => setUsers(res.data?.users || []))
        .catch(() => {});
    }
  }, [isManagerOrAdmin]);

  const canManageBugProject = (bug) => {
    const managerId = bug.project?.manager?._id || bug.project?.manager;
    return isAdmin || (isManagerOrAdmin && managerId === user?._id);
  };

  const canEditBug = (bug) =>
    canManageBugProject(bug) || bug.reportedBy?._id === user?._id;

  const canUpdateBugStatus = (bug) =>
    canEditBug(bug) || bug.assignedTo?._id === user?._id;

  const openCreateModal = () => {
    setEditingBug(null);
    setFormData({
      title: '',
      description: '',
      project: projects[0]?._id || '',
      severity: 'Medium',
      status: 'Open',
      assignedTo: '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (bug) => {
    setEditingBug(bug);
    setFormData({
      title: bug.title || '',
      description: bug.description || '',
      project: bug.project?._id || '',
      severity: bug.severity || 'Medium',
      status: bug.status || 'Open',
      assignedTo: bug.assignedTo?._id || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const next = {};
    if (!formData.title.trim() || formData.title.trim().length < 2) {
      next.title = 'Bug title must be at least 2 characters.';
    }
    if (!formData.description.trim()) {
      next.description = 'Bug description is required.';
    }
    if (!editingBug && !formData.project) {
      next.project = 'Please select a related project.';
    }
    setFormErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        severity: formData.severity,
        status: formData.status,
      };
      if (isManagerOrAdmin) {
        payload.assignedTo = formData.assignedTo || null;
      }
      if (!editingBug) {
        payload.project = formData.project;
        await bugApi.create(payload);
        toast.success('Bug reported successfully.');
      } else {
        await bugApi.update(editingBug._id, payload);
        toast.success('Bug updated successfully.');
      }
      setModalOpen(false);
      fetchBugs();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save bug report.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (e, bug, nextStatus) => {
    e.stopPropagation();
    try {
      await bugApi.updateStatus(bug._id, nextStatus);
      setBugs((prev) =>
        prev.map((item) => (item._id === bug._id ? { ...item, status: nextStatus } : item))
      );
      toast.success(`Bug status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'You are not authorized to change this bug status.'));
    }
  };

  const handleDeleteBug = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await bugApi.remove(deleteTarget._id);
      toast.success('Bug deleted.');
      setDeleteTarget(null);
      fetchBugs();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete bug.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Bug Report',
      render: (bug) => (
        <div>
          <Link
            to={`/bugs/${bug._id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-semibold text-slate-900 hover:text-indigo-600"
          >
            {bug.title}
          </Link>
          <p className="text-xs text-slate-500 line-clamp-1">{bug.description}</p>
        </div>
      ),
    },
    {
      key: 'project',
      label: 'Project',
      render: (bug) => <span className="text-slate-700">{bug.project?.name || '—'}</span>,
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (bug) => <Badge label={bug.severity} variant="priority" />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (bug) =>
        canUpdateBugStatus(bug) ? (
          <select
            value={bug.status}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => handleStatusChange(e, bug, e.target.value)}
            aria-label={`Change status for ${bug.title}`}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            {BUG_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        ) : (
          <Badge label={bug.status} variant="status" />
        ),
    },
    {
      key: 'assignedTo',
      label: 'Assignee',
      render: (bug) =>
        bug.assignedTo ? (
          <div className="flex items-center gap-2">
            <Avatar name={bug.assignedTo.name} size="sm" />
            <span>{bug.assignedTo.name}</span>
          </div>
        ) : (
          <span className="text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'createdAt',
      label: 'Reported',
      render: (bug) => <span className="text-slate-500">{formatDate(bug.createdAt)}</span>,
    },
    {
      key: 'actions',
      label: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (bug) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {canEditBug(bug) && (
            <button
              type="button"
              onClick={() => openEditModal(bug)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Edit bug"
            >
              <Edit3 className="h-4 w-4" />
            </button>
          )}
          {canManageBugProject(bug) && (
            <button
              type="button"
              onClick={() => setDeleteTarget(bug)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              aria-label="Delete bug"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Bug Tracker</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Log, triage, and resolve software defects across your projects.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Report Bug
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <FormInput
          placeholder="Search bugs..."
          icon={Search}
          value={filters.search}
          onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
        />
        <FormSelect
          placeholder="All projects"
          options={projects.map((p) => ({ value: p._id, label: p.name }))}
          value={filters.project}
          onChange={(e) => setFilters((p) => ({ ...p, project: e.target.value, page: 1 }))}
        />
        <FormSelect
          placeholder="All severities"
          options={BUG_SEVERITIES}
          value={filters.severity}
          onChange={(e) => setFilters((p) => ({ ...p, severity: e.target.value, page: 1 }))}
        />
        <FormSelect
          placeholder="All statuses"
          options={BUG_STATUSES}
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
        />
      </div>

      <DataTable
        columns={columns}
        data={bugs}
        loading={loading}
        onRowClick={(bug) => navigate(`/bugs/${bug._id}`)}
        pagination={meta}
        onPageChange={(nextPage) => setFilters((p) => ({ ...p, page: nextPage }))}
        emptyTitle="No bugs found"
        emptyDescription="Great news! No defects match your current filters."
        emptyAction={
          <Button onClick={openCreateModal}>
            <Bug className="h-4 w-4" />
            Report a Bug
          </Button>
        }
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBug ? 'Update Bug Report' : 'Report New Bug'}
        subtitle="Provide clear reproduction steps and severity."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput
            label="Bug title"
            placeholder="e.g., Session expires silently on idle tab"
            value={formData.title}
            onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
            error={formErrors.title}
          />

          <FormTextarea
            label="Description & reproduction steps"
            rows={4}
            placeholder="Steps to reproduce, expected behavior, and observed behavior..."
            value={formData.description}
            onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
            error={formErrors.description}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!editingBug && (
              <FormSelect
                label="Project"
                placeholder="Select project"
                options={projects.map((p) => ({ value: p._id, label: p.name }))}
                value={formData.project}
                onChange={(e) => setFormData((p) => ({ ...p, project: e.target.value }))}
                error={formErrors.project}
              />
            )}

            <FormSelect
              label="Severity"
              options={BUG_SEVERITIES}
              value={formData.severity}
              onChange={(e) => setFormData((p) => ({ ...p, severity: e.target.value }))}
            />

            <FormSelect
              label="Status"
              options={BUG_STATUSES}
              value={formData.status}
              onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
            />

            {isManagerOrAdmin && (
              <FormSelect
                label="Assign Developer"
                placeholder="Unassigned"
                options={users.map((u) => ({ value: u._id, label: `${u.name} (${u.role})` }))}
                value={formData.assignedTo}
                onChange={(e) => setFormData((p) => ({ ...p, assignedTo: e.target.value }))}
              />
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingBug ? 'Save Changes' : 'Submit Bug'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteBug}
        loading={deleting}
        title="Delete Bug Report"
        message={`Delete "${deleteTarget?.title}" permanently?`}
        confirmLabel="Delete Bug"
      />
    </div>
  );
}
