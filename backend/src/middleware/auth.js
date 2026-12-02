const jwt = require('jsonwebtoken');
const config = require('../config');
const AppError = require('../utils/AppError');

function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Login required'));
  }
  try {
    req.user = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    next();
  } catch {
    next(new AppError(401, 'UNAUTHENTICATED', 'Session expired, please log in again'));
  }
}

// admin is always allowed: requireRole('manager')
const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (req.user?.role === 'admin' || roles.includes(req.user?.role)) return next();
    next(new AppError(403, 'FORBIDDEN', 'You do not have permission to do this'));
  };

module.exports = { requireAuth, requireRole };
