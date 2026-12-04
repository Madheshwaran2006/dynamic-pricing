// OpenAPI description served at /api/docs. Each module adds its own paths here.
module.exports = {
  openapi: '3.0.3',
  info: { title: 'Dynamic Pricing API', version: '0.1.0' },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
  paths: {
    '/health': { get: { summary: 'Health check', responses: { 200: { description: 'OK' } } } },
    '/auth/login': {
      post: {
        summary: 'Log in',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: { email: { type: 'string' }, password: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Token and user' }, 401: { description: 'Rejected' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Current user',
        security: [{ bearer: [] }],
        responses: { 200: { description: 'User' }, 401: { description: 'Not logged in' } },
      },
    },
  },
};

const op = (summary) => ({
  summary,
  security: [{ bearer: [] }],
  responses: { 200: { description: 'OK' } },
});
const idParam = [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }];

Object.assign(module.exports.paths, {
  '/products': {
    get: op('List products (page, limit, search, category)'),
    post: op('Create (admin)'),
  },
  '/products/{id}': {
    parameters: idParam,
    get: op('Get product'),
    put: op('Update (admin)'),
    delete: op('Delete (admin); needs delete_sales=1 if the product has sales'),
  },
  '/products/{id}/stock': { parameters: idParam, patch: op('Update stock (admin)') },
  '/inventory/plan': { get: op('Next 30 days: reorder quantity and price advice (safety_pct)') },
  '/inventory/status': { get: op('Stock status and days of stock') },
});

Object.assign(module.exports.paths, {
  '/sales': { get: op('List sales (product_id, from, to, page, limit)') },
  '/sales/daily': { get: op('Daily unit totals (product_id, from, to)') },
  '/sales/months': { get: op('Months that have sales') },
  '/sales/uploads': { get: op('Upload history') },
  '/sales/uploads/{id}': { get: op('One upload: totals, stock changes and rows') },
  '/sales/template': { get: op('Download CSV template') },
  '/sales/generate': { post: op('Replace sales with simulated data (admin)') },
  '/sales/upload': { post: op('Upload CSV, multipart field "file" (admin)') },
});

Object.assign(module.exports.paths, {
  '/analysis/run': { post: op('Train, analyse and forecast all products (admin, manager)') },
  '/analysis/trends/{productId}': { get: op('History, forecast and metrics') },
  '/analysis/declining': { get: op('Products with declining demand') },
  '/analysis/evaluation': { get: op('Latest model metrics and elasticity table') },
});

Object.assign(module.exports.paths, {
  '/pricing/run': { post: op('Create recommendations (admin, manager)') },
  '/pricing/recommendations': { get: op('List (status, page, limit)') },
  '/pricing/recommendations/{id}/approve': { post: op('Approve: updates price and history') },
  '/pricing/recommendations/{id}/reject': { post: op('Reject, optional note') },
  '/pricing/history/{productId}': { get: op('Price history') },
});

Object.assign(module.exports.paths, {
  '/dashboard/summary': { get: op('KPIs, low stock and declining (days)') },
  '/dashboard/top-products': { get: op('Top 10 by revenue (days)') },
  '/dashboard/category': { get: op('Totals and monthly units by category') },
  '/dashboard/demand-trend': { get: op('Daily actuals and forecast (days, category)') },
  '/reports/{type}': { get: op('sales, pricing or inventory as csv, xlsx or pdf') },
});

Object.assign(module.exports.paths, {
  '/ai/status': { get: op('Is the assistant online') },
  '/ai/chat': { post: op('Ask a question') },
  '/ai/explain/{id}': { post: op('Explain a recommendation') },
  '/ai/reindex': { post: op('Rebuild the knowledge index (admin)') },
  '/reports/{type}/summary': { get: op('AI executive summary') },
});
