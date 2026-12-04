import api from './client';

export const fetchSales = (params) => api.get('/sales', { params }).then((r) => r.data);
export const fetchDaily = (params) => api.get('/sales/daily', { params }).then((r) => r.data.data);
export const fetchMonths = () => api.get('/sales/months').then((r) => r.data.data);
export const fetchUploads = () => api.get('/sales/uploads').then((r) => r.data.data);
export const fetchUpload = (id, page) =>
  api.get(`/sales/uploads/${id}`, { params: { page, limit: 15 } }).then((r) => r.data);
export const generateSales = (body) => api.post('/sales/generate', body).then((r) => r.data.data);

export function uploadSales(file, adjustStock, replace) {
  const form = new FormData();
  if (adjustStock) form.append('adjust_stock', '1');
  form.append('file', file);
  if (replace) form.append('replace', '1');
  return api.post('/sales/upload', form).then((r) => r.data.data);
}

export async function downloadTemplate() {
  const { data } = await api.get('/sales/template', { responseType: 'blob' });
  const url = URL.createObjectURL(data);
  Object.assign(document.createElement('a'), { href: url, download: 'sales_template.csv' }).click();
  URL.revokeObjectURL(url);
}
