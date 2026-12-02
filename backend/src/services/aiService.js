const config = require('../config');
const AppError = require('../utils/AppError');
const pricing = require('../repositories/pricingRepository');

const offline = () => new AppError(503, 'AI_OFFLINE', 'AI assistant offline');

// Language models are slow, so the timeout is generous.
async function call(path, { body, headers, timeout = 360_000 } = {}) {
  let response;
  try {
    response = await fetch(`${config.mlServiceUrl}/ai${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw offline();
  }
  if (response.status === 503) throw offline();
  if (!response.ok) {
    console.error(`AI ${path} failed: ${response.status} ${await response.text()}`);
    throw new AppError(502, 'AI_ERROR', 'The AI assistant could not answer');
  }
  return response.json();
}

async function status() {
  try {
    return await call('/status', { timeout: 6000 });
  } catch {
    return { online: false, reason: 'ML service is not running' };
  }
}

// The user's own token lets the assistant read exactly what that user may read.
const chat = (body, authorization) => call('/chat', { body, headers: { authorization } });

function explain(id) {
  const rec = pricing.find(id);
  if (!rec) throw new AppError(404, 'NOT_FOUND', 'Recommendation not found');
  const { product_id } = rec;
  const facts = pricing.facts(product_id, id);
  // Money is formatted here because small models drop digits when they reformat it.
  for (const key of [
    'original_price',
    'recommended_price',
    'expected_profit_original',
    'expected_profit_recommended',
    'cost_price',
  ]) {
    facts[key] = `₹${Math.round(facts[key]).toLocaleString('en-IN')}`;
  }
  return call(`/explain/${id}`, { body: facts });
}

const reportSummary = (report_type, period, facts) =>
  call('/report-summary', { body: { report_type, period, facts } });

function decisionDocument(d) {
  return {
    source: `decision_${d.id}`,
    text:
      `Price recommendation for ${d.name} (${d.sku}) was ${d.status}. ` +
      `Price ${d.original_price} to ${d.recommended_price} INR. Reason: ${d.reason} ` +
      `Manager note: ${d.manager_note || 'none'}.`,
  };
}

// Best effort: an offline assistant must never block an approval.
function recordDecision(id) {
  const documents = pricing.decisions(id).map(decisionDocument);
  call('/documents', { body: { documents }, timeout: 20_000 }).catch(() => {});
}

const reindex = () =>
  call('/reindex', { body: { documents: pricing.decisions().map(decisionDocument) } });

module.exports = { status, chat, explain, reportSummary, recordDecision, reindex };
