const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');
const { logActivity } = require('../services/activityService');

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password (no account enumeration)
  if (!user || !(await user.comparePassword(password))) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('This account is disabled');

  user.lastLoginAt = new Date();
  await user.save({ validateModifiedOnly: true });

  res.json({ success: true, data: { token: signToken(user), user: user.toJSON() } });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

// JWTs are stateless: the client discards the token. Endpoint kept for symmetry/auditing.
const logout = asyncHandler(async (req, res) => {
  res.json({ success: true, message: 'Logged out' });
});

const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(req.body.currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect');
  }
  user.password = req.body.newPassword;
  await user.save();
  await logActivity({ action: 'user.password_changed', entityType: 'User', entityId: user._id, message: `${user.name} changed their password`, user });
  res.json({ success: true, message: 'Password updated', data: { token: signToken(user) } });
});

module.exports = { login, me, logout, changePassword };
