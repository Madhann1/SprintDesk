const Bug = require('../models/Bug');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const User = require('../models/User');
const { AppError, asyncHandler, sendSuccess } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');
const {
  isProjectMemberOrManager,
  canManageProject,
  getAccessibleProjectIds,
  toIdString,
  escapeRegex,
} = require('../utils/accessControl');

const populateBugQuery = (query) =>
  query
    .populate('project', 'name status manager members')
    .populate('reportedBy', 'name email role')
    .populate('assignedTo', 'name email role');

const createBug = asyncHandler(async (req, res) => {
  const { title, description, project: projectId, assignedTo, severity, status } = req.body;

  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Related project not found.', 404);
  }

  if (!isProjectMemberOrManager(project, req.user)) {
    throw new AppError('You must be a member of this project to report a bug.', 403);
  }

  let assignee = null;
  if (assignedTo && canManageProject(project, req.user)) {
    const assigneeUser = await User.findById(assignedTo);
    if (!assigneeUser) {
      throw new AppError('Assigned developer does not exist.', 404);
    }
    assignee = assigneeUser._id;
    const memberSet = new Set(project.members.map((m) => m.toString()));
    memberSet.add(project.manager.toString());
    if (!memberSet.has(assignee.toString())) {
      project.members.push(assignee);
      await project.save();
    }
  }

  const bug = await Bug.create({
    title,
    description,
    project: project._id,
    reportedBy: req.user._id,
    assignedTo: assignee,
    severity: severity || 'Medium',
    status: status || 'Open',
  });

  const populatedBug = await populateBugQuery(Bug.findById(bug._id));

  await logActivity({
    user: req.user._id,
    action: 'BUG_REPORTED',
    entityType: 'Bug',
    entityId: bug._id,
    project: project._id,
    description: `${req.user.name} reported bug "${bug.title}" (${bug.severity})`,
    metadata: { severity: bug.severity, status: bug.status },
  });

  return sendSuccess(res, 201, 'Bug reported successfully', { bug: populatedBug });
});

const getBugs = asyncHandler(async (req, res) => {
  const {
    project,
    severity,
    status,
    assignedTo,
    search,
    page = 1,
    limit = 20,
  } = req.query;

  const filter = {};
  const accessibleIds = await getAccessibleProjectIds(req.user);
  if (accessibleIds !== null) {
    filter.$or = [
      { project: { $in: accessibleIds } },
      { reportedBy: req.user._id },
      { assignedTo: req.user._id },
    ];
  }

  if (project) {
    if (accessibleIds !== null && !accessibleIds.some((id) => id.toString() === project)) {
      return sendSuccess(res, 200, 'Bugs fetched successfully', { bugs: [] }, {
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
    }
    filter.project = project;
  }

  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (assignedTo) filter.assignedTo = assignedTo;

  if (search) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    const searchCond = [{ title: regex }, { description: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const skip = (pageNum - 1) * limitNum;

  const [bugs, total] = await Promise.all([
    populateBugQuery(Bug.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum)),
    Bug.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    'Bugs fetched successfully',
    { bugs },
    {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    }
  );
});

const getBugById = asyncHandler(async (req, res) => {
  const bug = await populateBugQuery(Bug.findById(req.params.id));
  if (!bug) {
    throw new AppError('Bug not found.', 404);
  }

  const isReporter = toIdString(bug.reportedBy) === toIdString(req.user._id);
  const isAssignee = toIdString(bug.assignedTo) === toIdString(req.user._id);
  if (!isReporter && !isAssignee && !isProjectMemberOrManager(bug.project, req.user)) {
    throw new AppError('You do not have access to this bug.', 403);
  }

  const activities = await Activity.find({ entityType: 'Bug', entityId: bug._id })
    .populate('user', 'name email role')
    .sort({ createdAt: -1 })
    .limit(20);

  return sendSuccess(res, 200, 'Bug fetched successfully', { bug, activities });
});

const updateBug = asyncHandler(async (req, res) => {
  const bug = await Bug.findById(req.params.id).populate('project');
  if (!bug) {
    throw new AppError('Bug not found.', 404);
  }

  const isManager = canManageProject(bug.project, req.user);
  const isReporter = toIdString(bug.reportedBy) === toIdString(req.user._id);
  if (!isManager && !isReporter) {
    throw new AppError('You are not authorized to edit this bug.', 403);
  }

  const { title, description, assignedTo, severity, status } = req.body;
  const previousStatus = bug.status;

  if (title !== undefined) bug.title = title;
  if (description !== undefined) bug.description = description;
  if (severity !== undefined) bug.severity = severity;
  if (status !== undefined) bug.status = status;

  if (assignedTo !== undefined) {
    if (!isManager) {
      throw new AppError('Only Admins or Project Managers can assign bugs.', 403);
    }
    if (assignedTo) {
      const assigneeUser = await User.findById(assignedTo);
      if (!assigneeUser) {
        throw new AppError('Assigned developer does not exist.', 404);
      }
      bug.assignedTo = assigneeUser._id;
      const project = await Project.findById(bug.project._id);
      if (project && !project.members.some((m) => m.toString() === assigneeUser._id.toString())) {
        project.members.push(assigneeUser._id);
        await project.save();
      }
    } else {
      bug.assignedTo = null;
    }
  }

  await bug.save();
  const updatedBug = await populateBugQuery(Bug.findById(bug._id));

  await logActivity({
    user: req.user._id,
    action: status && status !== previousStatus ? 'BUG_STATUS_UPDATED' : 'BUG_UPDATED',
    entityType: 'Bug',
    entityId: bug._id,
    project: bug.project._id,
    description:
      status && status !== previousStatus
        ? `${req.user.name} updated bug "${bug.title}" status to ${status}`
        : `${req.user.name} updated bug "${bug.title}"`,
    metadata: status && status !== previousStatus ? { from: previousStatus, to: status } : {},
  });

  return sendSuccess(res, 200, 'Bug updated successfully', { bug: updatedBug });
});

const updateBugStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const bug = await Bug.findById(req.params.id).populate('project');
  if (!bug) {
    throw new AppError('Bug not found.', 404);
  }

  const isAssignee = toIdString(bug.assignedTo) === toIdString(req.user._id);
  const isReporter = toIdString(bug.reportedBy) === toIdString(req.user._id);
  if (!canManageProject(bug.project, req.user) && !isAssignee && !isReporter) {
    throw new AppError('You are not authorized to update this bug status.', 403);
  }

  const previousStatus = bug.status;
  bug.status = status;
  await bug.save();

  const updatedBug = await populateBugQuery(Bug.findById(bug._id));

  if (previousStatus !== status) {
    await logActivity({
      user: req.user._id,
      action: 'BUG_STATUS_UPDATED',
      entityType: 'Bug',
      entityId: bug._id,
      project: bug.project._id,
      description: `${req.user.name} changed bug "${bug.title}" from ${previousStatus} to ${status}`,
      metadata: { from: previousStatus, to: status },
    });
  }

  return sendSuccess(res, 200, 'Bug status updated successfully', { bug: updatedBug });
});

const deleteBug = asyncHandler(async (req, res) => {
  const bug = await Bug.findById(req.params.id).populate('project');
  if (!bug) {
    throw new AppError('Bug not found.', 404);
  }

  if (!canManageProject(bug.project, req.user)) {
    throw new AppError('Only Admins or the Project Manager can delete bugs.', 403);
  }

  await bug.deleteOne();

  await logActivity({
    user: req.user._id,
    action: 'BUG_DELETED',
    entityType: 'Bug',
    entityId: bug._id,
    project: bug.project._id,
    description: `${req.user.name} deleted bug "${bug.title}"`,
  });

  return sendSuccess(res, 200, 'Bug deleted successfully', { id: bug._id });
});

module.exports = {
  createBug,
  getBugs,
  getBugById,
  updateBug,
  updateBugStatus,
  deleteBug,
};
