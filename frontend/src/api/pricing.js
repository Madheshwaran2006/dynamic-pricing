import api from './client';

const data = (response) => response.data.data;

export const runPricing = () => api.post('/pricing/run', {}, { timeout: 120_000 }).then(data);
export const fetchRecommendations = (status) =>
  api.get('/pricing/recommendations', { params: { status, limit: 100 } }).then(data);
export const decide = (id, action, note) =>
  api.post(`/pricing/recommendations/${id}/${action}`, note ? { note } : {}).then(data);
export const fetchPriceHistory = (productId) => api.get(`/pricing/history/${productId}`).then(data);
