const authService = require('../services/authService');

async function login(req, res, next) {
  try {
    const { email, password } = req.valid.body;
    res.json({ data: await authService.login(email, password) });
  } catch (err) {
    next(err);
  }
}

function me(req, res) {
  res.json({ data: authService.getUser(req.user.id) });
}

module.exports = { login, me };
