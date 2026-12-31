import axios from 'axios';

const configuredApiOrigin = import.meta.env.VITE_API_URL?.trim();
const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL?.trim();
const developmentApiOrigin = import.meta.env.DEV ? 'http://localhost:5000' : '';

if (import.meta.env.PROD && !configuredApiOrigin) {
  throw new Error('VITE_API_URL is required in production');
}

export const API_ORIGIN = configuredApiOrigin || developmentApiOrigin;
export const SOCKET_URL = configuredSocketUrl || API_ORIGIN;

const api = axios.create({
  baseURL: `${API_ORIGIN}/api`,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error?.config?.url || '';
    if (
      error?.response?.status === 401 &&
      !requestUrl.includes('/auth/') &&
      typeof unauthorizedHandler === 'function'
    ) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export const getApiErrorMessage = (error, fallback = 'Something went wrong') => {
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors[0].message || data.message || fallback;
  }
  return data?.message || error?.message || fallback;
};

export const authAPI = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

export const roomAPI = {
  getPublicRooms: () => api.get('/rooms'),
  getMyRooms: () => api.get('/rooms/my-rooms'),
  getRoomById: (roomId) => api.get(`/rooms/${roomId}`),
  createRoom: (payload) => api.post('/rooms', payload),
  joinRoom: (roomId) => api.post(`/rooms/${roomId}/join`),
  leaveRoom: (roomId) => api.post(`/rooms/${roomId}/leave`),
};

export const messageAPI = {
  getRoomMessages: (roomId, params = {}) => api.get(`/messages/${roomId}`, { params }),
};

export default api;
