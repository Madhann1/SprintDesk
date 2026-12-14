import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Plus, Search } from 'lucide-react';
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
import { PageLoader } from '../components/common/Loader';
import { Button, FormInput, FormSelect } from '../components/common/FormFields';
import TaskModal from '../components/tasks/TaskModal';

const COLUMN_ACCENTS = {
  Todo: 'border-t-slate-400',
  'In Progress': 'border-t-blue-500',
  'In Review': 'border-t-violet-500',
  Done: 'border-t-emerald-500',
};

export default function KanbanBoardPage() {
  const { isManagerOrAdmin } = useAuth();
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    project: '',
    priority: '',
    myTasks: false,
  });

  const fetchBoardTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await taskApi.getAll({
        search: filters.search || undefined,
        project: filters.project || undefined,
        priority: filters.priority || undefined,
        myTasks: filters.myTasks ? 'true' : undefined,
        limit: 100,
      });
      setTasks(res.data?.tasks || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load Kanban board.'));
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchBoardTasks();
  }, [fetchBoardTasks]);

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

  const moveTask = async (taskId, targetStatus) => {
    const targetTask = tasks.find((t) => t._id === taskId);
    if (!targetTask || targetTask.status === targetStatus) return;

    const previousStatus = targetTask.status;
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, status: targetStatus } : t))
    );

    try {
      await taskApi.updateStatus(taskId, targetStatus);
      toast.success(`Moved "${targetTask.title}" to ${targetStatus}`);
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => (t._id === taskId ? { ...t, status: previousStatus } : t))
      );
      toast.error(extractErrorMessage(err, 'Failed to move task.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Kanban Board</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Drag and drop cards or use quick selectors to move tasks across stages.
          </p>
        </div>

        {isManagerOrAdmin && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <FormInput
          placeholder="Search cards..."
          icon={Search}
          value={filters.search}
          onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
        />
        <FormSelect
          placeholder="All projects"
          options={projects.map((p) => ({ value: p._id, label: p.name }))}
          value={filters.project}
          onChange={(e) => setFilters((p) => ({ ...p, project: e.target.value }))}
        />
        <FormSelect
          placeholder="All priorities"
          options={TASK_PRIORITIES}
          value={filters.priority}
          onChange={(e) => setFilters((p) => ({ ...p, priority: e.target.value }))}
        />
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
          <input
            type="checkbox"
            checked={filters.myTasks}
            onChange={(e) => setFilters((p) => ({ ...p, myTasks: e.target.checked }))}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Assigned to me
        </label>
      </div>

      {loading ? (
        <PageLoader message="Loading Kanban columns..." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TASK_STATUSES.map((status) => {
            const colTasks = tasks.filter((t) => t.status === status);
            const isDragTarget = dragOverCol === status;

            return (
              <div
                key={status}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(status);
                }}
                onDragLeave={() => setDragOverCol('')}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverCol('');
                  const droppedId = e.dataTransfer?.getData('text/plain') || draggedTaskId;
                  if (droppedId) {
                    moveTask(droppedId, status);
                    setDraggedTaskId(null);
                  }
                }}
                className={`flex min-h-[420px] flex-col rounded-2xl border border-slate-200 border-t-4 bg-slate-100/70 p-3 transition-colors ${
                  COLUMN_ACCENTS[status] || 'border-t-indigo-500'
                } ${isDragTarget ? 'ring-2 ring-indigo-500/40 bg-indigo-50/40' : ''}`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h3 className="text-sm font-semibold text-slate-800">{status}</h3>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 shadow-sm">
                    {colTasks.length}
                  </span>
                </div>

                <div className="flex-1 space-y-3">
                  {colTasks.map((task) => (
                    <div
                      key={task._id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedTaskId(task._id);
                        e.dataTransfer?.setData('text/plain', task._id);
                      }}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverCol('');
                      }}
                      className="cursor-grab rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Badge label={task.priority} variant="priority" />
                        <span className="truncate text-[11px] font-medium text-slate-400">
                          {task.project?.name}
                        </span>
                      </div>

                      <Link
                        to={`/tasks/${task._id}`}
                        className="mt-2 block text-sm font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {task.title}
                      </Link>

                      {task.description && (
                        <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {task.assignedTo ? (
                            <Avatar name={task.assignedTo.name} size="sm" />
                          ) : (
                            <span className="text-[11px] text-slate-400">Unassigned</span>
                          )}
                          {task.dueDate && (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] ${
                                isOverdueDate(task.dueDate, task.status)
                                  ? 'font-semibold text-rose-600'
                                  : 'text-slate-500'
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatDate(task.dueDate)}
                            </span>
                          )}
                        </div>

                        <select
                          value={task.status}
                          onChange={(e) => moveTask(task._id, e.target.value)}
                          aria-label={`Move ${task.title}`}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                        >
                          {TASK_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}

                  {colTasks.length === 0 && (
                    <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400">
                      Drop tasks here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={fetchBoardTasks}
        projects={projects}
        users={users}
        defaultProjectId={filters.project}
      />
    </div>
  );
}
