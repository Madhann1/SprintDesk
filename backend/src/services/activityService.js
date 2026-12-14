const Activity = require('../models/Activity');

const logActivity = async ({
  user,
  action,
  entityType,
  entityId,
  project = null,
  task = null,
  description,
  metadata = {},
}) => {
  try {
    return await Activity.create({
      user,
      action,
      entityType,
      entityId,
      project,
      task,
      description,
      metadata,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Activity logging error:', err.message);
    }
    return null;
  }
};

module.exports = {
  logActivity,
};
