import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckSquare, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { taskApi } from '../api/taskApi';
import { projectApi } from '../api/projectApi';
import { userApi } from '../api/userApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { TASK_PRIORITIES, TASK_STATUSES } from '../utils/constants';
import { formatDate, isOverdueDate } from '../utils/formatDate';
import { Badge } from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import DataTable from '../components/common/DataTable';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { Button, FormInput, FormSelect } from '../components/common/FormFields';
import TaskModal from '../components/tasks/TaskModal';

export default function TasksPage() {
  const { user, isAdmin, isManagerOrAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    project: '',
    status: '',
    priority: '',
    myTasks: false,
    page: 1,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await taskApi.getAll({
        search: filters.search || undefined,
        project: filters.project || undefined,
        status: filters.status || undefined,
        priority: filters.priority || undefined,
        myTasks: filters.myTasks ? 'true' : undefined,
        page: filters.page,
        limit: 12,
      });
      setTasks(res.data?.tasks || []);
      setMeta(res.meta || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load tasks.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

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

  const canManageTask = (task) => {
    const managerId = task.project?.manager?._id || task.project?.manager;
    return isAdmin || (isManagerOrAdmin && managerId === user?._id);
  };

  const handleStatusChange = async (e, task) => {
    e.stopPropagation();
    const nextStatus = e.target.value;
    try {
      await taskApi.updateStatus(task._id, nextStatus);
      setTasks((prev) =>
        prev.map((item) => (item._id === task._id ? { ...item, status: nextStatus } : item))
      );
      toast.success(`Moved to ${nextStatus}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update status.'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await taskApi.remove(deleteTarget._id);
      toast.success('Task deleted.');
      setDeleteTarget(null);
      fetchTasks();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Task',
      render: (task) => (
        <div>
          <Link
            to={`/tasks/${task._id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-semibold text-slate-900 hover:text-indigo-600"
          >
            {task.title}
          </Link>
          <p className="text-xs text-slate-500">{task.project?.name || '—'}</p>
        </div>
      ),
    },
    {
      key: 'assignedTo',
      label: 'Assignee',
      render: (task) =>
        task.assignedTo ? (
          <div className="flex items-center gap-2">
            <Avatar name={task.assignedTo.name} size="sm" />
            <span className="text-slate-700">{task.assignedTo.name}</span>
          </div>
        ) : (
          <span className="text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (task) => <Badge label={task.priority} variant="priority" />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (task) => (
        <select
          value={task.status}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => handleStatusChange(e, task)}
          aria-label={`Change status for ${task.title}`}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          {TASK_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      render: (task) => (
        <span
          className={
            isOverdueDate(task.dueDate, task.status)
              ? 'font-semibold text-rose-600'
              : 'text-slate-600'
          }
        >
          {formatDate(task.dueDate)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: '',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (task) =>
        canManageTask(task) ? (
          <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => {
                setEditingTask(task);
                setModalOpen(true);
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Edit task"
            >
              <Edit3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(task)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              aria-label="Delete task"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Tasks</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Filter, prioritize, and update deliverable statuses across projects.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/kanban">
            <Button variant="secondary">Kanban View</Button>
          </Link>
          {isManagerOrAdmin && (
            <Button
              onClick={() => {
                setEditingTask(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <FormInput
          placeholder="Search tasks..."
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
          placeholder="All statuses"
          options={TASK_STATUSES}
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value, page: 1 }))}
        />
        <FormSelect
          placeholder="All priorities"
          options={TASK_PRIORITIES}
          value={filters.priority}
          onChange={(e) => setFilters((p) => ({ ...p, priority: e.target.value, page: 1 }))}
        />
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <input
            type="checkbox"
            checked={filters.myTasks}
            onChange={(e) => setFilters((p) => ({ ...p, myTasks: e.target.checked, page: 1 }))}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Assigned to me
        </label>
      </div>

      <DataTable
        columns={columns}
        data={tasks}
        loading={loading}
        onRowClick={(task) => navigate(`/tasks/${task._id}`)}
        pagination={meta}
        onPageChange={(nextPage) => setFilters((p) => ({ ...p, page: nextPage }))}
        emptyTitle="No tasks match your filters"
        emptyDescription="Try clearing a filter or create a new task."
        emptyAction={
          isManagerOrAdmin && (
            <Button
              onClick={() => {
                setEditingTask(null);
                setModalOpen(true);
              }}
            >
              <CheckSquare className="h-4 w-4" />
              Create Task
            </Button>
          )
        }
      />

      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={fetchTasks}
        projects={projects}
        users={users}
        task={editingTask}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Task"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Task"
      />
    </div>
  );
}
