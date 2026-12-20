const ActivityLog = require('../models/ActivityLog');

/**
 * Record an activity entry. Never throws: an audit-log hiccup must not break
 * the business operation that triggered it.
 */
async function logActivity({ action, entityType, entityId, message, user }) {
  try {
    await ActivityLog.create({ action, entityType, entityId, message, user: user?._id || user });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') console.warn('[activity] failed to log:', err.message);
  }
}

async function recentActivity(limit = 10) {
  return ActivityLog.find().sort({ createdAt: -1 }).limit(limit).populate('user', 'name').lean();
}

module.exports = { logActivity, recentActivity };
