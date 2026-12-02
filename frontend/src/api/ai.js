import api from './client';

const data = (response) => response.data.data;
const slow = { timeout: 400_000 };

export const fetchAiStatus = () => api.get('/ai/status').then(data);
export const askAi = (question, history) =>
  api.post('/ai/chat', { question, history }, slow).then(data);
export const explainRecommendation = (id) => api.post(`/ai/explain/${id}`, {}, slow).then(data);
export const fetchReportSummary = (type, params) =>
  api.get(`/reports/${type}/summary`, { params, ...slow }).then(data);
