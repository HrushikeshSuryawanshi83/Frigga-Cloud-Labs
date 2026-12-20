import api from './client';

const data = (p) => p.then((r) => r.data.data);
const full = (p) => p.then((r) => r.data);

export const authApi = {
  login: (body) => data(api.post('/auth/login', body)),
  me: () => data(api.get('/auth/me')),
  logout: () => full(api.post('/auth/logout')),
  changePassword: (body) => data(api.put('/auth/password', body)),
};

const crud = (base) => ({
  list: (params) => data(api.get(base, { params })),
  get: (id) => data(api.get(`${base}/${id}`)),
  create: (body) => data(api.post(base, body)),
  update: (id, body) => data(api.put(`${base}/${id}`, body)),
  remove: (id) => full(api.delete(`${base}/${id}`)),
});

export const customersApi = {
  ...crud('/customers'),
  setStatus: (id, isActive) => data(api.patch(`/customers/${id}/status`, { isActive })),
  bookings: (id, params) => data(api.get(`/customers/${id}/bookings`, { params })),
};

export const ownersApi = {
  ...crud('/owners'),
  setStatus: (id, isActive) => data(api.patch(`/owners/${id}/status`, { isActive })),
  payments: (id, params) => data(api.get(`/owners/${id}/payments`, { params })),
  assignments: (id, params) => data(api.get(`/owners/${id}/assignments`, { params })),
};

export const vehiclesApi = {
  ...crud('/vehicles'),
  setAvailability: (id, body) => data(api.patch(`/vehicles/${id}/availability`, body)),
  history: (id, params) => data(api.get(`/vehicles/${id}/history`, { params })),
};

export const bookingsApi = {
  list: (params) => data(api.get('/bookings', { params })),
  get: (id) => data(api.get(`/bookings/${id}`)),
  create: (body) => data(api.post('/bookings', body)),
  update: (id, body) => data(api.put(`/bookings/${id}`, body)),
  setStatus: (id, body) => data(api.patch(`/bookings/${id}/status`, body)),
  cancel: (id, reason) => data(api.post(`/bookings/${id}/cancel`, { reason })),
  matches: (id, params) => data(api.get(`/bookings/${id}/matches`, { params })),
  assign: (id, body) => data(api.post(`/bookings/${id}/assign`, body)),
  deliver: (id, formData) => full(api.post(`/bookings/${id}/deliver`, formData)),
};

export const paymentsApi = {
  list: (params) => data(api.get('/payments', { params })),
  create: (body) => data(api.post('/payments', body)),
  void: (id, reason) => data(api.post(`/payments/${id}/void`, { reason })),
  outstanding: (params) => data(api.get('/payments/outstanding', { params })),
};

export const insightsApi = {
  dashboard: () => data(api.get('/dashboard')),
  summary: (params) => data(api.get('/reports/summary', { params })),
};

export const publicApi = {
  track: (bookingId) => data(api.get(`/track/${encodeURIComponent(bookingId)}`)),
  config: () => data(api.get('/config')),
};
