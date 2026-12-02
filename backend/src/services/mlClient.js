const config = require('../config');
const AppError = require('../utils/AppError');

async function post(path, body) {
  let response;
  try {
    response = await fetch(`${config.mlServiceUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new AppError(503, 'ML_UNAVAILABLE', 'The ML service is not running');
  }
  if (!response.ok) {
    console.error(`ML ${path} failed: ${response.status} ${await response.text()}`);
    throw new AppError(502, 'ML_ERROR', 'The ML service rejected the request');
  }
  return response.json();
}

module.exports = { post };
