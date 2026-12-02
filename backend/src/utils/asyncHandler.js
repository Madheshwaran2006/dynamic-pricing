// Express 4 does not catch rejected promises, so async controllers are wrapped.
module.exports = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
