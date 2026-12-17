import axios from 'axios';

export const API_BASE = (import.meta.env.VITE_API_BASE || 'https://v2-fl-api.onrender.com').replace(/\/+$/, '');

export function wsBase() {
  return API_BASE.replace(/^http/, 'ws');
}

const client = axios.create({ baseURL: API_BASE });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('fl_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default client;
