const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const users = require('../repositories/userRepository');
const AppError = require('../utils/AppError');

async function login(email, password) {
  const user = users.findByEmail(email.toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Wrong email or password');
  }
  const { id, name, role } = user;
  const token = jwt.sign({ id, role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  return { token, user: { id, email: user.email, name, role } };
}

function getUser(id) {
  const user = users.findById(id);
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Account no longer exists');
  return user;
}

module.exports = { login, getUser };
