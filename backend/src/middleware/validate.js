const AppError = require('../utils/AppError');

// validate(zodSchema, 'body' | 'query' | 'params'); parsed values land in req.valid[source]
module.exports =
  (schema, source = 'body') =>
  (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      return next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid request',
          result.error.flatten().fieldErrors,
        ),
      );
    }
    req.valid = { ...req.valid, [source]: result.data };
    next();
  };
