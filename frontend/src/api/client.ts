import type { AuthResponse, Book, Borrow, Fine, FineSummary, GatewayRegistryStatus, Reservation, User } from '../types';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? '/api'
    : 'http://localhost:8080');

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(status: number, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  skipAuthRedirect = false
): Promise<T> {
  const token = localStorage.getItem('elibrary_jwt_token');
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let data: Record<string, unknown> | unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    const errObj = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
    const message =
      (errObj.error as string) ||
      (errObj.message as string) ||
      `Request failed with status ${response.status}`;

    if (response.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiError(
      response.status,
      message,
      errObj.fieldErrors as Record<string, string> | undefined
    );
  }

  return data as T;
}

export const authApi = {
  login: (username: string, password: string) =>
    request<AuthResponse>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ username, password }) },
      true
    ),
  register: (username: string, password: string) =>
    request<{ message: string; userId: number; username: string; role: string }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify({ username, password }) },
      true
    ),
  validate: (token: string) =>
    request<{ valid: boolean; username?: string; role?: string; userId?: number }>(
      `/auth/validate?token=${encodeURIComponent(token)}`,
      { method: 'GET' },
      true
    ),
  me: () => request<User>('/auth/me'),
  getUsers: () => request<User[]>('/auth/users'),
  createUserByAdmin: (username: string, password: string, role: string) =>
    request<User>('/auth/admin/users', {
      method: 'POST',
      body: JSON.stringify({ username, password, role }),
    }),
};

export const bookApi = {
  getAll: () => request<Book[]>('/books'),
  search: (keyword: string) =>
    request<Book[]>(`/books/search?keyword=${encodeURIComponent(keyword)}`),
  getById: (id: number) => request<Book>(`/books/${id}`),
  create: (book: Omit<Book, 'bookId'>) =>
    request<Book>('/books', { method: 'POST', body: JSON.stringify(book) }),
  update: (id: number, book: Omit<Book, 'bookId'>) =>
    request<Book>(`/books/${id}`, { method: 'PUT', body: JSON.stringify(book) }),
  remove: (id: number) => request<void>(`/books/${id}`, { method: 'DELETE' }),
};

export const borrowApi = {
  getAll: () => request<Borrow[]>('/borrows'),
  getByUser: (userId: number) => request<Borrow[]>(`/borrows/user/${userId}`),
  getActive: () => request<Borrow[]>('/borrows/active'),
  borrowBook: (userId: number, bookId: number) =>
    request<Borrow>(`/borrows?userId=${userId}&bookId=${bookId}`, { method: 'POST' }),
  returnBook: (borrowId: number) =>
    request<Borrow>(`/borrows/${borrowId}/return`, { method: 'POST' }),
  renewBook: (borrowId: number) =>
    request<Borrow>(`/borrows/${borrowId}/renew`, { method: 'POST' }),
};

export const reservationApi = {
  getAll: () => request<Reservation[]>('/reservations'),
  getByUser: (userId: number) => request<Reservation[]>(`/reservations/user/${userId}`),
  getBookWaitlist: (bookId: number) =>
    request<{ bookId: number; queueLength: number; queue: Reservation[] }>(`/reservations/book/${bookId}`),
  create: (userId: number, bookId: number) =>
    request<Reservation>(`/reservations?userId=${userId}&bookId=${bookId}`, { method: 'POST' }),
  claim: (reservationId: number) =>
    request<{ reservation: Reservation; borrow: Borrow }>(`/reservations/${reservationId}/claim`, {
      method: 'POST',
    }),
  cancel: (reservationId: number) =>
    request<Reservation>(`/reservations/${reservationId}`, { method: 'DELETE' }),
};

export const fineApi = {
  getAll: (status?: string) =>
    request<Fine[]>(status ? `/fines?status=${encodeURIComponent(status)}` : '/fines'),
  getByUser: (userId: number) => request<Fine[]>(`/fines/user/${userId}`),
  getByBorrow: (borrowId: number) => request<Fine[]>(`/fines/borrow/${borrowId}`),
  getSummary: () => request<FineSummary>('/fines/summary'),
  calculate: (borrowId: number, issueDate: string, returnDate: string, userId?: number) => {
    const params = new URLSearchParams({
      borrowId: String(borrowId),
      issueDate,
      returnDate,
    });
    if (userId) params.set('userId', String(userId));
    return request<Fine>(`/fines/calculate?${params.toString()}`, { method: 'POST' });
  },
  pay: (fineId: number) => request<Fine>(`/fines/${fineId}/pay`, { method: 'PUT' }),
  waive: (fineId: number) => request<Fine>(`/fines/${fineId}/waive`, { method: 'PUT' }),
};

export const gatewayApi = {
  health: () => request<{ status: string }>('/actuator/health', {}, true),
  services: () => request<GatewayRegistryStatus>('/gateway/services', {}, true),
  rawProbe: async (path: string, method: string) => {
    const token = localStorage.getItem('elibrary_jwt_token');
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = text;
    }
    return {
      status: res.status,
      correlationId: res.headers.get('X-Correlation-Id'),
      body: parsed,
    };
  },
};
