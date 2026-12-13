import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL !== undefined && import.meta.env.VITE_API_BASE_URL !== ''
    ? import.meta.env.VITE_API_BASE_URL
    : import.meta.env.PROD
      ? ''
      : 'http://localhost:8000';
const TOKEN_STORAGE_KEY = 'briefready_access_token';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  timeout: 60000,
});

let inMemoryAccessToken = null;
try {
  inMemoryAccessToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
} catch {
  inMemoryAccessToken = null;
}

export function setInMemoryToken(token) {
  inMemoryAccessToken = token || null;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearInMemoryToken() {
  inMemoryAccessToken = null;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

api.interceptors.request.use(
  (config) => {
    if (inMemoryAccessToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearInMemoryToken();
      window.dispatchEvent(new CustomEvent('briefready:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
