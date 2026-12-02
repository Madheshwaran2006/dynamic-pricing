const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  const body = {
    code: err.code || (status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST'),
    message: status >= 500 && !(err instanceof AppError) ? 'Something went wrong' : err.message,
  };
  if (err.details) body.details = err.details;
  res.status(status).json({ error: body });
}

module.exports = { notFound, errorHandler };
