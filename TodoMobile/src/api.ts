import AsyncStorage from '@react-native-async-storage/async-storage';

// Android emulator reaches the computer through 10.0.2.2. Change this to your LAN IP for a phone.
export const API_URL = 'http://10.0.2.2:4000';
const TOKEN_KEY = 'focusflow.session';

export type Priority = 'low' | 'medium' | 'high';
export type User = {id: string; email: string};
export type Task = {
  _id: string;
  title: string;
  description: string;
  scheduledAt: string;
  deadline: string;
  priority: Priority;
  completed: boolean;
  createdAt: string;
};
export type NewTask = Pick<Task, 'title' | 'description' | 'scheduledAt' | 'deadline' | 'priority'>;
type AuthResponse = {user: User; token: string};

export const session = {
  load: () => AsyncStorage.getItem(TOKEN_KEY),
  save: (token: string) => AsyncStorage.setItem(TOKEN_KEY, token),
  clear: () => AsyncStorage.removeItem(TOKEN_KEY),
};

async function request<T>(path: string, method = 'GET', body?: unknown, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
      },
      ...(body === undefined ? {} : {body: JSON.stringify(body)}),
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and API address.');
  }
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(data?.message || 'Request failed');
  return data as T;
}

export const api = {
  register: (email: string, password: string) => request<AuthResponse>('/auth/register', 'POST', {email, password}),
  login: (email: string, password: string) => request<AuthResponse>('/auth/login', 'POST', {email, password}),
  me: (token: string) => request<{user: User}>('/auth/me', 'GET', undefined, token),
  tasks: (token: string) => request<{tasks: Task[]}>('/tasks', 'GET', undefined, token),
  create: (token: string, task: NewTask) => request<{task: Task}>('/tasks', 'POST', task, token),
  complete: (token: string, id: string, completed: boolean) =>
    request<{task: Task}>(`/tasks/${id}`, 'PATCH', {completed}, token),
  remove: (token: string, id: string) => request<null>(`/tasks/${id}`, 'DELETE', undefined, token),
};
