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
