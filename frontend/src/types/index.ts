export type Role = 'USER' | 'ADMIN';

export interface User {
  id: number;
  username: string;
  role: Role;
}

export interface AuthResponse {
  token: string;
  type: string;
  username: string;
  role: Role;
  userId: number;
  expiresInMs?: number;
  message: string;
}

export interface DecodedJwt {
  sub?: string;
  role?: string;
  userId?: number;
  iss?: string;
  jti?: string;
  iat?: number;
  exp?: number;
  [key: string]: unknown;
}

export interface Book {
  bookId: number;
  title: string;
  author: string;
  availableCopies: number;
  isbn?: string | null;
  category?: string | null;
  digitalFormat?: string | null;
  publicationYear?: number | null;
}

export interface Borrow {
  borrowId: number;
  userId: number;
  bookId: number;
  issueDate: string;
  dueDate?: string | null;
  returnDate: string | null;
  renewalCount?: number;
}

export interface Reservation {
  reservationId: number;
  userId: number;
  bookId: number;
  status: 'PENDING' | 'READY_FOR_PICKUP' | 'FULFILLED' | 'CANCELLED' | string;
  createdAt: string;
  readyAt?: string | null;
  expiresAt?: string | null;
  queuePosition?: number | null;
}

export interface GatewayRegistryStatus {
  timestamp: string;
  gatewayStatus: string;
  registeredServicesCount: number;
  registeredServices: {
    serviceId: string;
    instanceCount: number;
    instances: { instanceId: string; host: string; port: number; uri: string }[];
  }[];
  routesCount: number;
  routes: { routeId: string; uri: string; predicate: string }[];
}

export interface Fine {
  fineId: number | null;
  borrowId: number;
  userId?: number | null;
  amount: number;
  status: 'UNPAID' | 'PAID' | 'WAIVED' | 'NO FINE' | string;
  updatedAt?: string;
}

export interface FineSummary {
  totalRecords: number;
  unpaidCount: number;
  paidCount: number;
  waivedCount: number;
  totalUnpaidAmount: number;
  totalCollectedAmount: number;
  totalWaivedAmount: number;
  borrowingDays: number;
  finePerDay: number;
}
