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
}

export interface Borrow {
  borrowId: number;
  userId: number;
  bookId: number;
  issueDate: string;
  returnDate: string | null;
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
