import api from './client';

const data = (response) => response.data.data;

export const runAnalysis = () => api.post('/analysis/run', {}, { timeout: 180_000 }).then(data);
export const fetchTrends = (id) => api.get(`/analysis/trends/${id}`).then(data);
export const fetchDeclining = () => api.get('/analysis/declining').then(data);
export const fetchEvaluation = () => api.get('/analysis/evaluation').then(data);
