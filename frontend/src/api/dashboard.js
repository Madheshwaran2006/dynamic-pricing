import api from './client';

const get = (path, params) => api.get(`/dashboard/${path}`, { params }).then((r) => r.data.data);

export const fetchSummary = (days) => get('summary', { days });
export const fetchTopProducts = (days) => get('top-products', { days });
export const fetchCategory = (days) => get('category', { days });
export const fetchDemandTrend = (days, category) => get('demand-trend', { days, category });

export async function downloadReport(type, params) {
  const { data } = await api.get(`/reports/${type}`, {
    params,
    responseType: 'blob',
    timeout: 400_000,
  });
  const url = URL.createObjectURL(data);
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: `${type}_report.${params.format}`,
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
