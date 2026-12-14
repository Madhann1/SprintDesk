import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity as ActivityIcon,
  ArrowLeft,
  Calendar,
  Edit3,
  Trash2,
} from 'lucide-react';
import { bugApi } from '../api/bugApi';
import { userApi } from '../api/userApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BUG_SEVERITIES, BUG_STATUSES } from '../utils/constants';
import { formatDateTime } from '../utils/formatDate';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { PageLoader } from '../components/common/Loader';
import { Button, FormInput, FormSelect, FormTextarea } from '../components/common/FormFields';

export default function BugDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin, isManagerOrAdmin } = useAuth();
  const toast = useToast();

  const [bug, setBug] = useState(null);
  const [activities, setActivities] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    severity: 'Medium',
    status: 'Open',
    assignedTo: '',
  });

  const fetchBug = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bugApi.getById(id);
      setBug(res.data?.bug || null);
      setActivities(res.data?.activities || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load bug details.'));
      navigate('/bugs', { replace: true });
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    fetchBug();
  }, [fetchBug]);

  useEffect(() => {
    if (!isManagerOrAdmin) return;
    userApi
      .getAll({ limit: 100, isActive: 'true' })
      .then((res) => setUsers(res.data?.users || []))
      .catch(() => {});
  }, [isManagerOrAdmin]);

  if (loading) {
    return <PageLoader message="Loading bug details..." />;
  }

  if (!bug) return null;

  const projectManagerId = bug.project?.manager?._id || bug.project?.manager;
  const canManage = isAdmin || (isManagerOrAdmin && projectManagerId === user?._id);
  const isReporter = bug.reportedBy?._id === user?._id;
  const isAssignee = bug.assignedTo?._id === user?._id;
  const canEdit = canManage || isReporter;
  const canUpdateStatus = canManage || isReporter || isAssignee;

  const openEditModal = () => {
    setFormData({
      title: bug.title || '',
      description: bug.description || '',
      severity: bug.severity || 'Medium',
      status: bug.status || 'Open',
      assignedTo: bug.assignedTo?._id || '',
    });
    setEditOpen(true);
  };

  const handleStatusChange = async (nextStatus) => {
    try {
      const res = await bugApi.updateStatus(bug._id, nextStatus);
      setBug(res.data.bug);
      toast.success(`Bug status updated to ${nextStatus}.`);
      fetchBug();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update bug status.'));
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.description.trim()) {
      toast.error('Title and description are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        severity: formData.severity,
        status: formData.status,
      };
      if (canManage) {
        payload.assignedTo = formData.assignedTo || null;
      }
      await bugApi.update(bug._id, payload);
      toast.success('Bug report updated.');
      setEditOpen(false);
      fetchBug();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update bug report.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await bugApi.remove(bug._id);
      toast.success('Bug deleted.');
      navigate('/bugs', { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete bug.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/bugs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Bug Tracker
        </Link>

        <div className="flex items-center gap-2">
          {canEdit && (
            <Button variant="secondary" size="sm" onClick={openEditModal}>
              <Edit3 className="h-4 w-4" />
              Edit Bug
            </Button>
          )}
          {canManage && (
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge label={bug.severity} variant="priority" />
                  <Badge label={bug.status} variant="status" />
                </div>
                <h2 className="mt-3 text-2xl font-bold text-slate-900">{bug.title}</h2>
              </div>

              {canUpdateStatus && (
                <select
                  value={bug.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  aria-label="Update bug status"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                >
                  {BUG_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Description &amp; Reproduction Steps
              </h3>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                {bug.description}
              </p>
            </div>
          </Card>

          <Card title="Activity History" subtitle="Timeline of bug updates and transitions">
            {activities.length === 0 ? (
              <p className="text-sm text-slate-500">No activity recorded for this bug yet.</p>
            ) : (
              <div className="space-y-3">
                {activities.map((item) => (
                  <div key={item._id} className="flex items-start gap-2.5 text-xs">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                      <ActivityIcon className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-slate-700">{item.description}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card title="Bug Metadata">
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500">Project</dt>
              <dd className="mt-1">
                {bug.project?._id ? (
                  <Link
                    to={`/projects/${bug.project._id}`}
                    className="font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    {bug.project.name}
                  </Link>
                ) : (
                  '—'
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Assigned Developer</dt>
              <dd className="mt-1.5">
                {bug.assignedTo ? (
                  <div className="flex items-center gap-2">
                    <Avatar name={bug.assignedTo.name} size="sm" />
                    <div>
                      <p className="font-medium text-slate-900">{bug.assignedTo.name}</p>
                      <p className="text-xs text-slate-400">{bug.assignedTo.email}</p>
                    </div>
                  </div>
                ) : (
                  <span className="text-slate-400">Unassigned</span>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Reported By</dt>
              <dd className="mt-1.5 flex items-center gap-2">
                <Avatar name={bug.reportedBy?.name} size="sm" />
                <div>
                  <p className="font-medium text-slate-900">{bug.reportedBy?.name || '—'}</p>
                  <p className="text-xs text-slate-400">{bug.reportedBy?.email}</p>
                </div>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Reported On</dt>
              <dd className="mt-1 inline-flex items-center gap-1.5 text-slate-700">
                <Calendar className="h-4 w-4 text-slate-400" />
                {formatDateTime(bug.createdAt)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Last Updated</dt>
              <dd className="mt-1 text-slate-600">{formatDateTime(bug.updatedAt)}</dd>
            </div>
          </dl>
        </Card>
      </div>

      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Bug Report"
        subtitle="Update severity, status, description, or developer assignment."
        size="lg"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <FormInput
            label="Bug title"
            value={formData.title}
            onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
          />
          <FormTextarea
            label="Description"
            rows={4}
            value={formData.description}
            onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            {canManage && (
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
            <Button variant="secondary" onClick={() => setEditOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Bug Report"
        message={`Delete "${bug.title}" permanently?`}
        confirmLabel="Delete Bug"
      />
    </div>
  );
}
