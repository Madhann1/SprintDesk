import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity as ActivityIcon,
  AlertTriangle,
  ArrowRight,
  Bug,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardApi } from '../api/dashboardApi';
import { extractErrorMessage } from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, StatCard } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import DataTable from '../components/common/DataTable';
import EmptyState from '../components/common/EmptyState';
import { SkeletonCard } from '../components/common/Loader';
import { Button } from '../components/common/FormFields';
import { formatDate, formatDateTime, isOverdueDate } from '../utils/formatDate';

const STATUS_BAR_COLORS = {
  Todo: '#64748b',
  'In Progress': '#3b82f6',
  'In Review': '#8b5cf6',
  Done: '#10b981',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, activityRes] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getActivity(10),
      ]);
      setStats(statsRes.data);
      setActivities(activityRes.data?.activities || []);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to load dashboard data.');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = stats?.summary || {
    totalProjects: 0,
    activeProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    openBugs: 0,
  };
  const completionRate =
    summary.totalTasks > 0
      ? Math.round((summary.completedTasks / summary.totalTasks) * 100)
      : 0;

  const recentTaskColumns = [
    {
      key: 'title',
      label: 'Task',
      render: (task) => (
        <div>
          <p className="font-medium text-slate-900">{task.title}</p>
          <p className="text-xs text-slate-500">{task.project?.name || '—'}</p>
        </div>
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
      render: (task) => <Badge label={task.status} variant="status" />,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      render: (task) => (
        <span
          className={
            isOverdueDate(task.dueDate, task.status)
              ? 'font-medium text-rose-600'
              : 'text-slate-600'
          }
        >
          {formatDate(task.dueDate)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Welcome back, {user?.name}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Real-time snapshot of your projects, task pipeline, and reported issues.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={loadDashboard}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <span>{error}</span>
          <Button variant="secondary" size="sm" onClick={loadDashboard}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="Total Projects"
            value={summary.totalProjects}
            helper={`${summary.activeProjects} active`}
            icon={FolderKanban}
            tone="indigo"
          />
          <StatCard
            label="Total Tasks"
            value={summary.totalTasks}
            helper="Across accessible projects"
            icon={ListTodo}
            tone="sky"
          />
          <StatCard
            label="Completed Tasks"
            value={summary.completedTasks}
            helper={`${completionRate}% completion rate`}
            icon={CheckCircle2}
            tone="emerald"
          />
          <StatCard
            label="Pending Tasks"
            value={summary.pendingTasks}
            helper="In Todo / Progress / Review"
            icon={Clock}
            tone="indigo"
          />
          <StatCard
            label="Overdue Tasks"
            value={summary.overdueTasks}
            helper={summary.overdueTasks > 0 ? 'Needs attention' : 'All on schedule'}
            icon={AlertTriangle}
            tone={summary.overdueTasks > 0 ? 'amber' : 'emerald'}
          />
          <StatCard
            label="Open Bugs"
            value={summary.openBugs}
            helper="Open or investigating"
            icon={Bug}
            tone="rose"
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card
          title="Task Status Distribution"
          subtitle="Breakdown of tasks across workflow columns"
          action={
            <Link
              to="/kanban"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Open Kanban <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {loading ? (
            <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
          ) : stats?.taskStatusDistribution?.some((item) => item.count > 0) ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.taskStatusDistribution}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Tasks" radius={[8, 8, 0, 0]} maxBarSize={52}>
                    {stats.taskStatusDistribution.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_BAR_COLORS[entry.status] || '#4f46e5'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title="No tasks tracked yet"
              description="Tasks added to your projects will appear in this workflow breakdown."
            />
          )}
        </Card>

        <Card
          title="Project Completion Progress"
          subtitle="Completion percentage across your accessible projects"
          action={
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View Projects <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {loading ? (
            <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
          ) : stats?.projectProgress?.length ? (
            <div className="space-y-4">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.projectProgress}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#f8fafc' }}
                      formatter={(value, _name, item) => [
                        `${value}% (${item.payload.completedTasks}/${item.payload.totalTasks} tasks)`,
                        'Progress',
                      ]}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="progress"
                      name="Completion %"
                      fill="#4f46e5"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {stats.projectProgress.slice(0, 4).map((project) => (
                  <Link
                    key={project._id}
                    to={`/projects/${project._id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2 text-xs transition-colors hover:border-indigo-200 hover:bg-slate-50"
                  >
                    <span className="truncate font-semibold text-slate-800">{project.name}</span>
                    <span className="shrink-0 font-semibold text-indigo-600">
                      {project.progress}%
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              icon={FolderKanban}
              title="No projects yet"
              description="Once you create or join a project, completion progress will appear here."
            />
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Recent Tasks</h3>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              All Tasks <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <DataTable
            columns={recentTaskColumns}
            data={stats?.recentTasks || []}
            loading={loading}
            onRowClick={(task) => navigate(`/tasks/${task._id}`)}
            emptyTitle="No recent tasks"
            emptyDescription="Tasks created in your projects will show up here."
          />
        </div>

        <div className="space-y-6">
          <Card title="Upcoming Deadlines" subtitle="Open tasks sorted by due date">
            {loading ? (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-12 rounded-xl bg-slate-100" />
                <div className="h-12 rounded-xl bg-slate-100" />
              </div>
            ) : stats?.upcomingDeadlines?.length ? (
              <div className="space-y-2.5">
                {stats.upcomingDeadlines.map((task) => (
                  <Link
                    key={task._id}
                    to={`/tasks/${task._id}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 transition-colors hover:border-indigo-200 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
                      <p className="truncate text-xs text-slate-500">{task.project?.name || '—'}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          task.isOverdue ? 'text-rose-600' : 'text-slate-600'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {formatDate(task.dueDate)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No upcoming task deadlines.</p>
            )}
          </Card>

          <Card title="Recent Activity" subtitle="Latest workspace events">
            {loading ? (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-10 rounded-xl bg-slate-100" />
                <div className="h-10 rounded-xl bg-slate-100" />
              </div>
            ) : activities.length ? (
              <div className="space-y-3">
                {activities.slice(0, 6).map((item) => (
                  <div key={item._id} className="flex items-start gap-2.5 text-xs">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                      <ActivityIcon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-700 leading-snug">{item.description}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No recent activity recorded.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
