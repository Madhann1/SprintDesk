const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const { AppError, asyncHandler, sendSuccess } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');
const {
  isProjectMemberOrManager,
  canManageProject,
  getAccessibleProjectIds,
  toIdString,
  escapeRegex,
} = require('../utils/accessControl');

const populateTaskQuery = (query) =>
  query
    .populate('project', 'name status manager members')
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email role')
    .populate('updatedBy', 'name email role');

const createTask = asyncHandler(async (req, res) => {
  const { title, description, project: projectId, assignedTo, priority, status, dueDate } = req.body;

  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  if (!canManageProject(project, req.user)) {
    throw new AppError('Only Admins or the assigned Project Manager can create tasks in this project.', 403);
  }

  if (assignedTo) {
    const assigneeUser = await User.findById(assignedTo);
    if (!assigneeUser) {
      throw new AppError('Assigned user does not exist.', 404);
    }
    const memberSet = new Set(project.members.map((m) => m.toString()));
    memberSet.add(project.manager.toString());
    if (!memberSet.has(assignedTo.toString())) {
      project.members.push(assignedTo);
      await project.save();
    }
  }

  const task = await Task.create({
    title,
    description: description || '',
    project: project._id,
    assignedTo: assignedTo || null,
    createdBy: req.user._id,
    updatedBy: req.user._id,
    priority: priority || 'Medium',
    status: status || 'Todo',
    dueDate: dueDate || null,
  });

  const populatedTask = await populateTaskQuery(Task.findById(task._id));

  await logActivity({
    user: req.user._id,
    action: 'TASK_CREATED',
    entityType: 'Task',
    entityId: task._id,
    project: project._id,
    task: task._id,
    description: `${req.user.name} created task "${task.title}"`,
    metadata: { priority: task.priority, status: task.status },
  });

  if (populatedTask.assignedTo) {
    await logActivity({
      user: req.user._id,
      action: 'TASK_ASSIGNED',
      entityType: 'Task',
      entityId: task._id,
      project: project._id,
      task: task._id,
      description: `${req.user.name} assigned task "${task.title}" to ${populatedTask.assignedTo.name}`,
      metadata: { assignedTo: populatedTask.assignedTo._id },
    });
  }

  return sendSuccess(res, 201, 'Task created successfully', { task: populatedTask });
});

const getTasks = asyncHandler(async (req, res) => {
  const {
    project,
    status,
    priority,
    assignedTo,
    myTasks,
    search,
    page = 1,
    limit = 20,
    sort = '-createdAt',
  } = req.query;

  const filter = {};

  if (req.user.role === 'Developer') {
    const accessibleIds = await getAccessibleProjectIds(req.user);
    filter.$or = [
      { assignedTo: req.user._id },
      { project: { $in: accessibleIds } },
    ];
  } else if (req.user.role === 'Project Manager') {
    const accessibleIds = await getAccessibleProjectIds(req.user);
    filter.project = { $in: accessibleIds };
  }

  if (project) {
    if (filter.project && filter.project.$in) {
      const allowed = filter.project.$in.some((id) => id.toString() === project);
      if (!allowed) {
        return sendSuccess(res, 200, 'Tasks fetched successfully', { tasks: [] }, {
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 1,
        });
      }
    }
    filter.project = project;
  }

  if (myTasks === 'true') {
    filter.assignedTo = req.user._id;
  } else if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;

  if (search) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    const searchCondition = [{ title: regex }, { description: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCondition }];
      delete filter.$or;
    } else {
      filter.$or = searchCondition;
    }
  }

  const allowedSorts = {
    '-createdAt': { createdAt: -1 },
    createdAt: { createdAt: 1 },
    dueDate: { dueDate: 1 },
    '-dueDate': { dueDate: -1 },
    priority: { priority: 1 },
  };
  const sortOrder = allowedSorts[sort] || { createdAt: -1 };

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const skip = (pageNum - 1) * limitNum;

  const [tasks, total] = await Promise.all([
    populateTaskQuery(Task.find(filter).sort(sortOrder).skip(skip).limit(limitNum)),
    Task.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    'Tasks fetched successfully',
    { tasks },
    {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    }
  );
});

const getTaskById = asyncHandler(async (req, res) => {
  const task = await populateTaskQuery(Task.findById(req.params.id));
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const isAssignee = toIdString(task.assignedTo) === toIdString(req.user._id);
  if (!isAssignee && !isProjectMemberOrManager(task.project, req.user)) {
    throw new AppError('You do not have access to this task.', 403);
  }

  const [comments, activities] = await Promise.all([
    Comment.find({ task: task._id })
      .populate('author', 'name email role')
      .sort({ createdAt: 1 }),
    Activity.find({ task: task._id })
      .populate('user', 'name email role')
      .sort({ createdAt: -1 })
      .limit(30),
  ]);

  return sendSuccess(res, 200, 'Task fetched successfully', {
    task,
    comments,
    activities,
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).populate('project');
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  if (!canManageProject(task.project, req.user)) {
    throw new AppError('Only Admins or the Project Manager can edit task details.', 403);
  }

  const { title, description, assignedTo, priority, status, dueDate } = req.body;
  const previousStatus = task.status;
  const previousAssignee = toIdString(task.assignedTo);

  if (title !== undefined) task.title = title;
  if (description !== undefined) task.description = description;
  if (assignedTo !== undefined) {
    if (assignedTo) {
      const assigneeUser = await User.findById(assignedTo);
      if (!assigneeUser) {
        throw new AppError('Assigned user does not exist.', 404);
      }
      task.assignedTo = assigneeUser._id;
      const project = await Project.findById(task.project._id);
      if (project && !project.members.some((m) => m.toString() === assigneeUser._id.toString())) {
        project.members.push(assigneeUser._id);
        await project.save();
      }
    } else {
      task.assignedTo = null;
    }
  }
  if (priority !== undefined) task.priority = priority;
  if (status !== undefined) task.status = status;
  if (dueDate !== undefined) task.dueDate = dueDate || null;
  task.updatedBy = req.user._id;

  await task.save();
  const updatedTask = await populateTaskQuery(Task.findById(task._id));
  const nextAssignee = toIdString(updatedTask.assignedTo);

  if (assignedTo !== undefined && nextAssignee !== previousAssignee) {
    await logActivity({
      user: req.user._id,
      action: 'TASK_ASSIGNED',
      entityType: 'Task',
      entityId: task._id,
      project: task.project._id,
      task: task._id,
      description: updatedTask.assignedTo
        ? `${req.user.name} assigned task "${task.title}" to ${updatedTask.assignedTo.name}`
        : `${req.user.name} unassigned task "${task.title}"`,
      metadata: { from: previousAssignee || null, to: nextAssignee || null },
    });
  }

  if (status && status !== previousStatus) {
    await logActivity({
      user: req.user._id,
      action: 'TASK_STATUS_UPDATED',
      entityType: 'Task',
      entityId: task._id,
      project: task.project._id,
      task: task._id,
      description: `${req.user.name} moved task "${task.title}" from ${previousStatus} to ${status}`,
      metadata: { from: previousStatus, to: status },
    });
  } else if (assignedTo === undefined || nextAssignee === previousAssignee) {
    await logActivity({
      user: req.user._id,
      action: 'TASK_UPDATED',
      entityType: 'Task',
      entityId: task._id,
      project: task.project._id,
      task: task._id,
      description: `${req.user.name} updated task "${task.title}"`,
    });
  }

  return sendSuccess(res, 200, 'Task updated successfully', { task: updatedTask });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const task = await Task.findById(req.params.id).populate('project');
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const isAssignee = toIdString(task.assignedTo) === toIdString(req.user._id);
  const canUpdate =
    canManageProject(task.project, req.user) ||
    isAssignee ||
    isProjectMemberOrManager(task.project, req.user);

  if (!canUpdate) {
    throw new AppError('You are not authorized to update the status of this task.', 403);
  }

  const previousStatus = task.status;
  task.status = status;
  task.updatedBy = req.user._id;
  await task.save();

  const updatedTask = await populateTaskQuery(Task.findById(task._id));

  if (previousStatus !== status) {
    await logActivity({
      user: req.user._id,
      action: 'TASK_STATUS_UPDATED',
      entityType: 'Task',
      entityId: task._id,
      project: task.project._id,
      task: task._id,
      description: `${req.user.name} moved task "${task.title}" from ${previousStatus} to ${status}`,
      metadata: { from: previousStatus, to: status },
    });
  }

  return sendSuccess(res, 200, 'Task status updated successfully', { task: updatedTask });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).populate('project');
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  if (!canManageProject(task.project, req.user)) {
    throw new AppError('Only Admins or the Project Manager can delete tasks.', 403);
  }

  await Promise.all([
    Comment.deleteMany({ task: task._id }),
    task.deleteOne(),
  ]);

  await logActivity({
    user: req.user._id,
    action: 'TASK_DELETED',
    entityType: 'Task',
    entityId: task._id,
    project: task.project._id,
    description: `${req.user.name} deleted task "${task.title}"`,
  });

  return sendSuccess(res, 200, 'Task deleted successfully', { id: task._id });
});

module.exports = {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
};
