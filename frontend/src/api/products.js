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

export const createProduct = (body) => api.post('/products', body);
export const updateProduct = (id, body) => api.put(`/products/${id}`, body);
export const deleteProduct = (id) => api.delete(`/products/${id}`);
