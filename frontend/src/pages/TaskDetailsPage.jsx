import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity as ActivityIcon,
  ArrowLeft,
  Calendar,
  Edit3,
  MessageSquare,
  Send,
  Trash2,
} from 'lucide-react';
import { taskApi } from '../api/taskApi';
import { projectApi } from '../api/projectApi';
import { userApi } from '../api/userApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { TASK_STATUSES } from '../utils/constants';
import { formatDate, formatDateTime, isOverdueDate } from '../utils/formatDate';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { PageLoader } from '../components/common/Loader';
import { Button, FormTextarea } from '../components/common/FormFields';
import TaskModal from '../components/tasks/TaskModal';

export default function TaskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin, isManagerOrAdmin } = useAuth();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchTaskDetails = useCallback(async () => {
    setLoading(true);
    try {
      const res = await taskApi.getById(id);
      setTask(res.data?.task || null);
      setComments(res.data?.comments || []);
      setActivities(res.data?.activities || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load task details.'));
      navigate('/tasks', { replace: true });
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    fetchTaskDetails();
  }, [fetchTaskDetails]);

  useEffect(() => {
    if (!isManagerOrAdmin) return;
    Promise.all([
      projectApi.getAll({ limit: 100 }),
      userApi.getAll({ limit: 100, isActive: 'true' }),
    ])
      .then(([projRes, userRes]) => {
        setProjects(projRes.data?.projects || []);
        setUsers(userRes.data?.users || []);
      })
      .catch(() => {});
  }, [isManagerOrAdmin]);

  if (loading) {
    return <PageLoader message="Loading task details..." />;
  }

  if (!task) return null;

  const projectManagerId = task.project?.manager?._id || task.project?.manager;
  const canManage =
    isAdmin || (isManagerOrAdmin && projectManagerId === user?._id);

  const handleStatusChange = async (nextStatus) => {
    try {
      const res = await taskApi.updateStatus(task._id, nextStatus);
      setTask(res.data.task);
      toast.success(`Status updated to ${nextStatus}`);
      fetchTaskDetails();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update task status.'));
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    setPostingComment(true);
    try {
      const res = await taskApi.addComment(task._id, commentText.trim());
      setComments((prev) => [...prev, res.data.comment]);
      setCommentText('');
      toast.success('Comment added.');
      fetchTaskDetails();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to post comment.'));
    } finally {
      setPostingComment(false);
    }
  };

  const handleDeleteTask = async () => {
    setDeleting(true);
    try {
      await taskApi.remove(task._id);
      toast.success('Task deleted.');
      navigate('/tasks', { replace: true });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/tasks"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tasks
        </Link>

        {canManage && (
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
              <Edit3 className="h-4 w-4" />
              Edit
            </Button>
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge label={task.priority} variant="priority" />
                  <Badge label={task.status} variant="status" />
                </div>
                <h2 className="mt-3 text-2xl font-bold text-slate-900">{task.title}</h2>
              </div>

              <select
                value={task.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                aria-label="Update task status"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                {TASK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Description
              </h3>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                {task.description || 'No description provided for this task.'}
              </p>
            </div>
          </Card>

          <Card
            title={`Discussion (${comments.length})`}
            subtitle="Collaborate with teammates on implementation details"
          >
            <div className="space-y-4">
              {comments.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <MessageSquare className="h-4 w-4 text-slate-400" />
                  No comments yet. Start the conversation below.
                </div>
              ) : (
                comments.map((c) => (
                  <div
                    key={c._id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar name={c.author?.name} size="sm" />
                        <span className="text-sm font-semibold text-slate-900">
                          {c.author?.name}
                        </span>
                        <Badge label={c.author?.role || 'Developer'} variant="role" />
                      </div>
                      <span className="text-xs text-slate-400">
                        {formatDateTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                      {c.content}
                    </p>
                  </div>
                ))
              )}

              <form onSubmit={handleAddComment} className="border-t border-slate-100 pt-4 space-y-3">
                <FormTextarea
                  label="Add a comment"
                  rows={3}
                  placeholder="Share progress, blockers, or review feedback..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    loading={postingComment}
                    disabled={!commentText.trim()}
                  >
                    <Send className="h-4 w-4" />
                    Post Comment
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Task Details">
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500">Project</dt>
                <dd className="mt-1">
                  {task.project?._id ? (
                    <Link
                      to={`/projects/${task.project._id}`}
                      className="font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {task.project.name}
                    </Link>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Assignee</dt>
                <dd className="mt-1.5">
                  {task.assignedTo ? (
                    <div className="flex items-center gap-2">
                      <Avatar name={task.assignedTo.name} size="sm" />
                      <div>
                        <p className="font-medium text-slate-900">{task.assignedTo.name}</p>
                        <p className="text-xs text-slate-400">{task.assignedTo.email}</p>
                      </div>
                    </div>
                  ) : (
                    <span className="text-slate-400">Unassigned</span>
                  )}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Created By</dt>
                <dd className="mt-1 font-medium text-slate-800">{task.createdBy?.name || '—'}</dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Due Date</dt>
                <dd
                  className={`mt-1 inline-flex items-center gap-1.5 font-medium ${
                    isOverdueDate(task.dueDate, task.status) ? 'text-rose-600' : 'text-slate-800'
                  }`}
                >
                  <Calendar className="h-4 w-4 text-slate-400" />
                  {formatDate(task.dueDate)}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Created At</dt>
                <dd className="mt-1 text-slate-600">{formatDateTime(task.createdAt)}</dd>
              </div>
            </dl>
          </Card>

          <Card title="Activity History" subtitle="Recent audit log">
            {activities.length === 0 ? (
              <p className="text-sm text-slate-500">No activity recorded.</p>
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
      </div>

      <TaskModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={fetchTaskDetails}
        projects={projects}
        users={users}
        task={task}
      />

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteTask}
        loading={deleting}
        title="Delete Task"
        message={`Delete "${task.title}" permanently?`}
        confirmLabel="Delete Task"
      />
    </div>
  );
}
