const Project = require('../models/Project');

const toIdString = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val._id) return val._id.toString();
  return val.toString();
};

const isProjectMemberOrManager = (project, user) => {
  if (!project || !user) return false;
  if (user.role === 'Admin') return true;
  const userId = toIdString(user._id);
  if (toIdString(project.manager) === userId) return true;
  if (toIdString(project.createdBy) === userId) return true;
  return Array.isArray(project.members) && project.members.some((m) => toIdString(m) === userId);
};

const canManageProject = (project, user) => {
  if (!project || !user) return false;
  if (user.role === 'Admin') return true;
  if (user.role === 'Project Manager') {
    return toIdString(project.manager) === toIdString(user._id);
  }
  return false;
};

const getAccessibleProjectIds = async (user) => {
  if (user.role === 'Admin') {
    return null;
  }
  if (user.role === 'Project Manager') {
    return Project.find({
      $or: [
        { manager: user._id },
        { members: user._id },
        { createdBy: user._id },
      ],
    }).distinct('_id');
  }
  return Project.find({ members: user._id }).distinct('_id');
};

const escapeRegex = (str = '') =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = {
  toIdString,
  isProjectMemberOrManager,
  canManageProject,
  getAccessibleProjectIds,
  escapeRegex,
};
