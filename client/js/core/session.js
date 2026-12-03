import api from './api.js';
import { setMe, clearMe } from './store.js';
import { navigate } from './router.js';
import { toast } from './ui.js';

export async function logout() {
  let message = 'You have been logged out successfully.';
  let type = 'success';
  try {
    await api.post('/auth/logout');
  } catch {
    message = 'The server could not confirm logout. Your local session was cleared.';
    type = 'warning';
  }
  clearMe();
  toast(message, type);
  await navigate('/login', { replace: true });
}

export async function login(email, password, rememberMe = false) {
  const response = await api.post('/auth/login', { email, password, rememberMe });
  setMe(response.data);
  return response.data;
}

export async function register(payload) {
  const response = await api.post('/auth/register', payload);
  setMe(response.data);
  return response.data;
}

export function homePathFor(session) {
  if (!session) return '/login';
  const role = session.user ? session.user.role : session.role;
  return role === 'ADMIN' ? '/admin' : '/student';
}
