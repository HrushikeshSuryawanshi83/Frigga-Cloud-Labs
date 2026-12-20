import axios from 'axios';

export const TOKEN_KEY = 'tempolink_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    if (status === 401 && !url.includes('/auth/login') && onUnauthorized) onUnauthorized();
    return Promise.reject(error);
  }
);

/** Extract a human-readable message from any API/network error. */
export function errorMessage(err, fallback = 'Something went wrong') {
  if (!err) return fallback;
  if (err.code === 'ECONNABORTED') return 'The server took too long to respond';
  if (!err.response) return 'Cannot reach the server. Is the backend running?';
  return err.response.data?.message || fallback;
}

/** Field-level validation errors keyed by field path (e.g. "pickup.city"). */
export function fieldErrors(err) {
  const list = err?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return list.reduce((acc, e) => {
    const key = String(e.field || '').replace(/^(body|query|params)\./, '');
    if (key && !acc[key]) acc[key] = e.message;
    return acc;
  }, {});
}

/** Download a CSV (or any file) from an authenticated endpoint. */
export async function downloadFile(url, params, fallbackName = 'export.csv') {
  const res = await api.get(url, { params, responseType: 'blob' });
  const disposition = res.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const name = match ? match[1] : fallbackName;
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

export default api;
