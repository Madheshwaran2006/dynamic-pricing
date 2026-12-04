import api from './client';

export async function fetchProducts() {
  const rows = [];
  let total = Infinity;
  for (let page = 1; rows.length < total; page += 1) {
    const { data } = await api.get('/products', { params: { page, limit: 100 } });
    if (!data.data.length) break;
    rows.push(...data.data);
    total = data.meta.total;
  }
  return rows;
}

export const fetchPlan = () => api.get('/inventory/plan').then((r) => r.data.data);
export const createProduct = (body) => api.post('/products', body);
export const updateProduct = (id, body) => api.put(`/products/${id}`, body);
export const deleteProduct = (id, deleteSales) =>
  api.delete(`/products/${id}`, { params: deleteSales ? { delete_sales: 1 } : {} });
