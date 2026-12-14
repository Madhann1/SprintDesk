const Project = require('../models/Project');
const Task = require('../models/Task');
const Bug = require('../models/Bug');
const Activity = require('../models/Activity');
const { asyncHandler, sendSuccess } = require('../utils/apiResponse');
const { getAccessibleProjectIds } = require('../utils/accessControl');
const { TASK_STATUSES } = require('../models/Task');

const getDashboardStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const accessibleProjectIds = await getAccessibleProjectIds(req.user);

  const projectFilter = accessibleProjectIds !== null ? { _id: { $in: accessibleProjectIds } } : {};
  let taskFilter = {};
  let bugFilter = {};

  if (req.user.role === 'Developer') {
    taskFilter = { assignedTo: req.user._id };
    bugFilter = {
      $or: [{ assignedTo: req.user._id }, { reportedBy: req.user._id }],
    };
  } else if (accessibleProjectIds !== null) {
    taskFilter = { project: { $in: accessibleProjectIds } };
    bugFilter = { project: { $in: accessibleProjectIds } };
  }

  const [
    projects,
    totalTasks,
    completedTasks,
    overdueTasks,
    openBugs,
    statusAgg,
    recentTasks,
    upcomingTasks,
  ] = await Promise.all([
    Project.find(projectFilter).select('name status dueDate').sort({ updatedAt: -1 }),
    Task.countDocuments(taskFilter),
    Task.countDocuments({ ...taskFilter, status: 'Done' }),
    Task.countDocuments({
      ...taskFilter,
      status: { $ne: 'Done' },
      dueDate: { $ne: null, $lt: now },
    }),
    Bug.countDocuments({ ...bugFilter, status: { $in: ['Open', 'Investigating'] } }),
    Task.aggregate([
      { $match: taskFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Task.find(taskFilter)
      .populate('project', 'name')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 })
      .limit(5),
    Task.find({
      ...taskFilter,
      status: { $ne: 'Done' },
      dueDate: { $ne: null },
    })
      .populate('project', 'name')
      .populate('assignedTo', 'name email')
      .sort({ dueDate: 1 })
      .limit(6),
  ]);

  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === 'Active').length;
  const pendingTasks = totalTasks - completedTasks;

  const statusMap = {};
  statusAgg.forEach((item) => {
    statusMap[item._id] = item.count;
  });

  const taskStatusDistribution = TASK_STATUSES.map((status) => ({
    status,
    count: statusMap[status] || 0,
  }));

  const projectIds = projects.map((p) => p._id);
  const projectTaskMatch =
    req.user.role === 'Developer'
      ? { project: { $in: projectIds }, assignedTo: req.user._id }
      : { project: { $in: projectIds } };

  const projectProgressAgg = await Task.aggregate([
    { $match: projectTaskMatch },
    {
      $group: {
        _id: '$project',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
        },
      },
    },
  ]);

  const progressMap = {};
  projectProgressAgg.forEach((row) => {
    progressMap[row._id.toString()] = row;
  });

  const projectProgress = projects.slice(0, 8).map((proj) => {
    const stats = progressMap[proj._id.toString()] || { totalTasks: 0, completedTasks: 0 };
    const progress =
      stats.totalTasks > 0
        ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
        : 0;
    return {
      _id: proj._id,
      name: proj.name,
      status: proj.status,
      totalTasks: stats.totalTasks,
      completedTasks: stats.completedTasks,
      progress,
    };
  });

  const upcomingDeadlines = upcomingTasks.map((t) => {
    const obj = t.toJSON();
    obj.isOverdue = Boolean(t.dueDate && new Date(t.dueDate) < now);
    return obj;
  });

  return sendSuccess(res, 200, 'Dashboard statistics fetched', {
    summary: {
      totalProjects,
      activeProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      openBugs,
    },
    taskStatusDistribution,
    projectProgress,
    recentTasks,
    upcomingDeadlines,
  });
});

const getRecentActivity = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 50);
  const accessibleProjectIds = await getAccessibleProjectIds(req.user);

  const filter =
    accessibleProjectIds !== null
      ? { $or: [{ project: { $in: accessibleProjectIds } }, { user: req.user._id }] }
      : {};

  const activities = await Activity.find(filter)
    .populate('user', 'name email role')
    .populate('project', 'name')
    .populate('task', 'title')
    .sort({ createdAt: -1 })
    .limit(limit);

  return sendSuccess(res, 200, 'Recent activity fetched', { activities });
});

module.exports = {
  getDashboardStats,
  getRecentActivity,
};
