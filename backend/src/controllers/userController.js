const User = require('../models/User');
const { AppError, asyncHandler, sendSuccess } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');
const { escapeRegex } = require('../utils/accessControl');

const getUsers = asyncHandler(async (req, res) => {
  const { search, role, isActive, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (role) {
    filter.role = role;
  }
  if (isActive !== undefined && isActive !== '') {
    filter.isActive = isActive === 'true';
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { jobTitle: regex }];
  }

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const skip = (pageNum - 1) * limitNum;

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    User.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    200,
    'Users fetched successfully',
    { users },
    {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    }
  );
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  return sendSuccess(res, 200, 'User fetched successfully', { user });
});

const updateUser = asyncHandler(async (req, res) => {
  const { role, name, jobTitle } = req.body;
  const targetUser = await User.findById(req.params.id);

  if (!targetUser) {
    throw new AppError('User not found.', 404);
  }

  if (role && targetUser._id.toString() === req.user._id.toString() && role !== targetUser.role) {
    throw new AppError('You cannot change your own role.', 403);
  }

  const previousRole = targetUser.role;
  if (role !== undefined) targetUser.role = role;
  if (name !== undefined) targetUser.name = name;
  if (jobTitle !== undefined) targetUser.jobTitle = jobTitle;

  await targetUser.save();

  if (role && role !== previousRole) {
    await logActivity({
      user: req.user._id,
      action: 'USER_ROLE_UPDATED',
      entityType: 'User',
      entityId: targetUser._id,
      description: `${req.user.name} changed ${targetUser.name}'s role from ${previousRole} to ${role}`,
      metadata: { from: previousRole, to: role },
    });
  }

  return sendSuccess(res, 200, 'User updated successfully', { user: targetUser });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  const targetUser = await User.findById(req.params.id);

  if (!targetUser) {
    throw new AppError('User not found.', 404);
  }

  if (targetUser._id.toString() === req.user._id.toString()) {
    throw new AppError('You cannot deactivate your own account.', 403);
  }

  targetUser.isActive = Boolean(isActive);
  await targetUser.save();

  await logActivity({
    user: req.user._id,
    action: targetUser.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: targetUser._id,
    description: `${req.user.name} ${targetUser.isActive ? 'activated' : 'deactivated'} ${targetUser.name}'s account`,
  });

  return sendSuccess(
    res,
    200,
    `User account ${targetUser.isActive ? 'activated' : 'deactivated'} successfully`,
    { user: targetUser }
  );
});

module.exports = {
  getUsers,
  getUserById,
  updateUser,
  updateUserStatus,
};
