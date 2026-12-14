const Project = require('../models/Project');
const Task = require('../models/Task');
const Bug = require('../models/Bug');
const Comment = require('../models/Comment');
const User = require('../models/User');
const { AppError, asyncHandler, sendSuccess } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');
const {
  isProjectMemberOrManager,
  canManageProject,
  getAccessibleProjectIds,
  escapeRegex,
} = require('../utils/accessControl');

const populateProjectQuery = (query) =>
  query
    .populate('manager', 'name email role jobTitle')
    .populate('members', 'name email role jobTitle isActive')
    .populate('createdBy', 'name email role');

const createProject = asyncHandler(async (req, res) => {
  const { name, description, manager, members = [], startDate, dueDate, status } = req.body;

  let managerId = req.user._id;
  if (req.user.role === 'Admin' && manager) {
    managerId = manager;
  }

  const managerUser = await User.findById(managerId);
  if (!managerUser) {
    throw new AppError('Assigned project manager does not exist.', 404);
  }

  const memberSet = new Set(members.map((m) => m.toString()));
  memberSet.add(managerId.toString());

  const project = await Project.create({
    name,
    description,
    manager: managerId,
    members: Array.from(memberSet),
    startDate,
    dueDate,
    status: status || 'Planning',
    createdBy: req.user._id,
  });

  const populatedProject = await populateProjectQuery(Project.findById(project._id));

  await logActivity({
    user: req.user._id,
    action: 'PROJECT_CREATED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    description: `${req.user.name} created project "${project.name}"`,
  });

  return sendSuccess(res, 201, 'Project created successfully', { project: populatedProject });
});

const getProjects = asyncHandler(async (req, res) => {
  const { search, status, page = 1, limit = 10, sort = '-createdAt' } = req.query;

  const filter = {};
  const accessibleIds = await getAccessibleProjectIds(req.user);
  if (accessibleIds !== null) {
    filter._id = { $in: accessibleIds };
  }

  if (status) {
    filter.status = status;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: regex }, { description: regex }];
  }

  const allowedSorts = {
    '-createdAt': { createdAt: -1 },
    createdAt: { createdAt: 1 },
    dueDate: { dueDate: 1 },
    '-dueDate': { dueDate: -1 },
    name: { name: 1 },
  };
  const sortOrder = allowedSorts[sort] || { createdAt: -1 };

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
  const skip = (pageNum - 1) * limitNum;

  const [projects, total] = await Promise.all([
    populateProjectQuery(
      Project.find(filter).sort(sortOrder).skip(skip).limit(limitNum)
    ),
    Project.countDocuments(filter),
  ]);

  const projectIds = projects.map((p) => p._id);
  const taskAgg = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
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

  const statsMap = {};
  taskAgg.forEach((item) => {
    statsMap[item._id.toString()] = {
      totalTasks: item.totalTasks,
      completedTasks: item.completedTasks,
    };
  });

  const enrichedProjects = projects.map((p) => {
    const obj = p.toJSON();
    const counts = statsMap[p._id.toString()] || { totalTasks: 0, completedTasks: 0 };
    obj.taskStats = counts;
    return obj;
  });

  return sendSuccess(
    res,
    200,
    'Projects fetched successfully',
    { projects: enrichedProjects },
    {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    }
  );
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await populateProjectQuery(Project.findById(req.params.id));
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (!isProjectMemberOrManager(project, req.user)) {
    throw new AppError('You do not have access to this project.', 403);
  }

  const [tasks, bugs] = await Promise.all([
    Task.find({ project: project._id })
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 }),
    Bug.find({ project: project._id })
      .populate('reportedBy', 'name email')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 }),
  ]);

  return sendSuccess(res, 200, 'Project fetched successfully', {
    project,
    tasks,
    bugs,
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (!canManageProject(project, req.user)) {
    throw new AppError('You are not authorized to update this project.', 403);
  }

  const { name, description, manager, members, startDate, dueDate, status } = req.body;

  if (name !== undefined) project.name = name;
  if (description !== undefined) project.description = description;
  if (startDate !== undefined) project.startDate = startDate;
  if (dueDate !== undefined) project.dueDate = dueDate;
  if (status !== undefined) project.status = status;

  if (manager !== undefined && req.user.role === 'Admin') {
    const managerUser = await User.findById(manager);
    if (!managerUser) {
      throw new AppError('Assigned project manager does not exist.', 404);
    }
    project.manager = manager;
  }

  if (Array.isArray(members)) {
    const memberSet = new Set(members.map((m) => m.toString()));
    memberSet.add(project.manager.toString());
    project.members = Array.from(memberSet);
  }

  await project.save();
  const updatedProject = await populateProjectQuery(Project.findById(project._id));

  await logActivity({
    user: req.user._id,
    action: 'PROJECT_UPDATED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    description: `${req.user.name} updated project "${project.name}"`,
  });

  return sendSuccess(res, 200, 'Project updated successfully', { project: updatedProject });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (!canManageProject(project, req.user)) {
    throw new AppError('You are not authorized to delete this project.', 403);
  }

  const taskIds = await Task.find({ project: project._id }).distinct('_id');

  await Promise.all([
    Comment.deleteMany({ task: { $in: taskIds } }),
    Task.deleteMany({ project: project._id }),
    Bug.deleteMany({ project: project._id }),
    project.deleteOne(),
  ]);

  await logActivity({
    user: req.user._id,
    action: 'PROJECT_DELETED',
    entityType: 'Project',
    entityId: project._id,
    description: `${req.user.name} deleted project "${project.name}"`,
  });

  return sendSuccess(res, 200, 'Project and associated items deleted successfully', {
    id: project._id,
  });
});

module.exports = {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
};
