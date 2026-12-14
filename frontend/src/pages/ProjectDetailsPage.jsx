import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bug, Calendar, CheckSquare, Plus, Users } from 'lucide-react';
import { projectApi } from '../api/projectApi';
import { userApi } from '../api/userApi';
import { bugApi } from '../api/bugApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BUG_SEVERITIES } from '../utils/constants';
import { formatDate, isOverdueDate } from '../utils/formatDate';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import { PageLoader } from '../components/common/Loader';
import { Button, FormInput, FormSelect, FormTextarea } from '../components/common/FormFields';
import TaskModal from '../components/tasks/TaskModal';

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin, isManagerOrAdmin } = useAuth();
  const toast = useToast();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [bugs, setBugs] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('tasks');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [bugForm, setBugForm] = useState({ title: '', description: '', severity: 'Medium' });
  const [submittingBug, setSubmittingBug] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    try {
      const res = await projectApi.getById(id);
      setProject(res.data?.project || null);
      setTasks(res.data?.tasks || []);
      setBugs(res.data?.bugs || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load project details.'));
      navigate('/projects', { replace: true });
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  useEffect(() => {
    if (!isManagerOrAdmin) return;
    userApi
      .getAll({ limit: 100, isActive: 'true' })
      .then((res) => setUsers(res.data?.users || []))
      .catch(() => {});
  }, [isManagerOrAdmin]);

  if (loading) {
    return <PageLoader message="Loading project workspace..." />;
  }

  if (!project) return null;

  const canManage = isAdmin || (isManagerOrAdmin && project.manager?._id === user?._id);
  const completedCount = tasks.filter((t) => t.status === 'Done').length;
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const handleReportBug = async (e) => {
    e.preventDefault();
    if (!bugForm.title.trim() || !bugForm.description.trim()) {
      toast.error('Bug title and description are required.');
      return;
    }
    setSubmittingBug(true);
    try {
      await bugApi.create({
        title: bugForm.title.trim(),
        description: bugForm.description.trim(),
        severity: bugForm.severity,
        project: project._id,
      });
      toast.success('Bug reported successfully.');
      setBugModalOpen(false);
      setBugForm({ title: '', description: '', severity: 'Medium' });
      loadProject();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to report bug.'));
    } finally {
      setSubmittingBug(false);
    }
  };

  const taskColumns = [
    {
      key: 'title',
      label: 'Task',
      render: (t) => <span className="font-medium text-slate-900">{t.title}</span>,
    },
    {
      key: 'assignedTo',
      label: 'Assignee',
      render: (t) =>
        t.assignedTo ? (
          <div className="flex items-center gap-2">
            <Avatar name={t.assignedTo.name} size="sm" />
            <span>{t.assignedTo.name}</span>
          </div>
        ) : (
          <span className="text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (t) => <Badge label={t.priority} variant="priority" />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (t) => <Badge label={t.status} variant="status" />,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      render: (t) => (
        <span className={isOverdueDate(t.dueDate, t.status) ? 'font-medium text-rose-600' : ''}>
          {formatDate(t.dueDate)}
        </span>
      ),
    },
  ];

  const bugColumns = [
    {
      key: 'title',
      label: 'Bug',
      render: (b) => (
        <div>
          <p className="font-medium text-slate-900">{b.title}</p>
          <p className="text-xs text-slate-500 line-clamp-1">{b.description}</p>
        </div>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (b) => <Badge label={b.severity} variant="priority" />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (b) => <Badge label={b.status} variant="status" />,
    },
    {
      key: 'reportedBy',
      label: 'Reporter',
      render: (b) => <span>{b.reportedBy?.name || '—'}</span>,
    },
    {
      key: 'createdAt',
      label: 'Reported',
      render: (b) => <span>{formatDate(b.createdAt)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </Link>
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold text-slate-900">{project.name}</h2>
              <Badge label={project.status} variant="status" />
            </div>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{project.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManage && (
              <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Task
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => setBugModalOpen(true)}>
              <Bug className="h-4 w-4" />
              Report Bug
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Project Manager</p>
            <div className="mt-1.5 flex items-center gap-2">
              <Avatar name={project.manager?.name} size="sm" />
              <span className="text-sm font-semibold text-slate-900">{project.manager?.name}</span>
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Timeline</p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-slate-800">
              <Calendar className="h-4 w-4 text-slate-400" />
              {formatDate(project.startDate)} – {formatDate(project.dueDate)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Team Size</p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Users className="h-4 w-4 text-slate-400" />
              {project.members?.length || 0} members
            </p>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Completion</span>
              <span className="text-indigo-600 font-semibold">{progress}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <button
              type="button"
              onClick={() => setActiveTab('tasks')}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                activeTab === 'tasks'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <CheckSquare className="h-4 w-4" />
              Tasks ({tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bugs')}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                activeTab === 'bugs'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Bug className="h-4 w-4" />
              Bugs ({bugs.length})
            </button>
          </div>

          {activeTab === 'tasks' ? (
            <DataTable
              columns={taskColumns}
              data={tasks}
              onRowClick={(t) => navigate(`/tasks/${t._id}`)}
              emptyTitle="No tasks in this project"
              emptyDescription="Tasks created for this project will appear here."
            />
          ) : (
            <DataTable
              columns={bugColumns}
              data={bugs}
              onRowClick={(b) => navigate(`/bugs/${b._id}`)}
              emptyTitle="No bugs reported"
              emptyDescription="Zero defects reported for this project so far."
            />
          )}
        </div>

        <Card title="Project Team" subtitle={`${project.members?.length || 0} collaborators`}>
          <div className="space-y-3">
            {(project.members || []).map((member) => (
              <div key={member._id} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={member.name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{member.name}</p>
                    <p className="truncate text-xs text-slate-400">{member.jobTitle || member.email}</p>
                  </div>
                </div>
                <Badge label={member.role} variant="role" />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <TaskModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        onSaved={loadProject}
        projects={[project]}
        users={users.length ? users : project.members || []}
        defaultProjectId={project._id}
      />

      <Modal
        isOpen={bugModalOpen}
        onClose={() => setBugModalOpen(false)}
        title="Report Project Bug"
        subtitle={`Log an issue against ${project.name}`}
      >
        <form onSubmit={handleReportBug} className="space-y-4">
          <FormInput
            label="Bug title"
            value={bugForm.title}
            onChange={(e) => setBugForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g., Filter dropdown resets pagination"
          />
          <FormTextarea
            label="Description"
            rows={4}
            value={bugForm.description}
            onChange={(e) => setBugForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Steps to reproduce, expected vs actual behavior..."
          />
          <FormSelect
            label="Severity"
            options={BUG_SEVERITIES}
            value={bugForm.severity}
            onChange={(e) => setBugForm((p) => ({ ...p, severity: e.target.value }))}
          />
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setBugModalOpen(false)} disabled={submittingBug}>
              Cancel
            </Button>
            <Button type="submit" loading={submittingBug}>
              Submit Bug
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
