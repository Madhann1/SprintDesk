const Comment = require('../models/Comment');
const Task = require('../models/Task');
const { AppError, asyncHandler, sendSuccess } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');
const { isProjectMemberOrManager, toIdString } = require('../utils/accessControl');

const addComment = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).populate('project');
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const isAssignee = toIdString(task.assignedTo) === toIdString(req.user._id);
  if (!isAssignee && !isProjectMemberOrManager(task.project, req.user)) {
    throw new AppError('You are not authorized to comment on this task.', 403);
  }

  const comment = await Comment.create({
    task: task._id,
    author: req.user._id,
    content: req.body.content,
  });

  const populatedComment = await Comment.findById(comment._id).populate(
    'author',
    'name email role'
  );

  await logActivity({
    user: req.user._id,
    action: 'COMMENT_ADDED',
    entityType: 'Comment',
    entityId: comment._id,
    project: task.project._id,
    task: task._id,
    description: `${req.user.name} commented on "${task.title}"`,
  });

  return sendSuccess(res, 201, 'Comment added successfully', { comment: populatedComment });
});

const getCommentsByTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).populate('project');
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const isAssignee = toIdString(task.assignedTo) === toIdString(req.user._id);
  if (!isAssignee && !isProjectMemberOrManager(task.project, req.user)) {
    throw new AppError('You do not have access to comments on this task.', 403);
  }

  const comments = await Comment.find({ task: task._id })
    .populate('author', 'name email role')
    .sort({ createdAt: 1 });

  return sendSuccess(res, 200, 'Comments fetched successfully', { comments });
});

module.exports = {
  addComment,
  getCommentsByTask,
};
