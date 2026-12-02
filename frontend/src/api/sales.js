import api from './client';

export const fetchSales = (params) => api.get('/sales', { params }).then((r) => r.data);
export const fetchDaily = (params) => api.get('/sales/daily', { params }).then((r) => r.data.data);
export const generateSales = (body) => api.post('/sales/generate', body).then((r) => r.data.data);

export function uploadSales(file) {
  const form = new FormData();
  form.append('file', file);
  return api.post('/sales/upload', form).then((r) => r.data.data);
}

export async function downloadTemplate() {
  const { data } = await api.get('/sales/template', { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  Object.assign(document.createElement('a'), { href: url, download: 'sales_template.csv' }).click();
  URL.revokeObjectURL(url);
}
