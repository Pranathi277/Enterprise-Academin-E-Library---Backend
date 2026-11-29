import React, { useCallback, useEffect, useState } from 'react';
import {
  RotateCcw,
  Calendar,
  Clock,
  Plus,
  X,
  BookCheck,
  RefreshCw,
  BookmarkCheck,
  Trash2,
} from 'lucide-react';
import { authApi, bookApi, borrowApi, fineApi, reservationApi, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Book, Borrow, Reservation, User } from '../types';

function computeDueInfo(loan: Borrow) {
  let dueStr = loan.dueDate || '';
  if (!dueStr) {
    const issue = new Date(loan.issueDate + 'T00:00:00');
    const due = new Date(issue);
    due.setDate(due.getDate() + 7 * (1 + (loan.renewalCount || 0)));
    dueStr = due.toISOString().slice(0, 10);
  }

  if (loan.returnDate) {
    return { dueStr, isOverdue: false, label: `Returned ${loan.returnDate}` };
  }

  const due = new Date(dueStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0) {
    const lateDays = Math.abs(diffDays);
    return {
      dueStr,
      isOverdue: true,
      label: `Overdue by ${lateDays}d (Est. $${lateDays * 10})`,
    };
  }
  return {
    dueStr,
    isOverdue: false,
    label: diffDays === 0 ? 'Due today' : `${diffDays}d remaining`,
  };
}

export function BorrowsPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [borrows, setBorrows] = useState<Borrow[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [tab, setTab] = useState<'active' | 'returned' | 'all' | 'waitlist'>('active');
  const [loading, setLoading] = useState(true);
  const [returningId, setReturningId] = useState<number | null>(null);
  const [renewingId, setRenewingId] = useState<number | null>(null);
  const [claimingId, setClaimingId] = useState<number | null>(null);

  const [issueModal, setIssueModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number>(0);
  const [selectedBookId, setSelectedBookId] = useState<number>(0);
  const [issuing, setIssuing] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [borrowList, reservationList, bookList, userList] = await Promise.all([
        isAdmin ? borrowApi.getAll() : borrowApi.getByUser(user.id),
        isAdmin ? reservationApi.getAll() : reservationApi.getByUser(user.id),
        bookApi.getAll(),
        isAdmin ? authApi.getUsers().catch(() => []) : Promise.resolve([]),
      ]);
      setBorrows(borrowList);
      setReservations(reservationList);
      setBooks(bookList);
      setUsers(userList);
    } catch (err) {
      showToast('error', 'Load Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReturn = async (loan: Borrow) => {
    setReturningId(loan.borrowId);
    try {
      await borrowApi.returnBook(loan.borrowId);
      const fines = await fineApi.getByBorrow(loan.borrowId).catch(() => []);
      if (fines.length > 0 && fines[0].amount > 0) {
        showToast(
          'warning',
          `Loan #${loan.borrowId} Returned with Overdue Fine`,
          `Book restocked. Assessed penalty: $${fines[0].amount.toFixed(2)} (${fines[0].status}).`
        );
      } else {
        showToast(
          'success',
          `Loan #${loan.borrowId} Returned`,
          'Book inventory restocked and waitlist queue notified.'
        );
      }
      await loadData();
    } catch (err) {
      showToast('error', 'Return Failed', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setReturningId(null);
    }
  };

  const handleRenew = async (loan: Borrow) => {
    setRenewingId(loan.borrowId);
    try {
      const renewed = await borrowApi.renewBook(loan.borrowId);
      showToast(
        'success',
        `Loan #${loan.borrowId} Renewed`,
        `Due date extended by +7 days to ${renewed.dueDate}.`
      );
      await loadData();
    } catch (err) {
      showToast('error', 'Renewal Blocked', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setRenewingId(null);
    }
  };

  const handleClaim = async (res: Reservation) => {
    setClaimingId(res.reservationId);
    try {
      const result = await reservationApi.claim(res.reservationId);
      showToast(
        'success',
        'Reservation Claimed',
        `Checked out Loan #${result.borrow.borrowId}. Due ${result.borrow.dueDate}.`
      );
      await loadData();
    } catch (err) {
      showToast('error', 'Claim Failed', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setClaimingId(null);
    }
  };

  const handleCancelReservation = async (res: Reservation) => {
    try {
      await reservationApi.cancel(res.reservationId);
      showToast('info', 'Reservation Cancelled', `Reservation #${res.reservationId} cancelled.`);
      await loadData();
    } catch (err) {
      showToast('error', 'Cancel Failed', err instanceof ApiError ? err.message : 'Error');
    }
  };

  const handleAdminIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !selectedBookId) return;
    setIssuing(true);
    try {
      const created = await borrowApi.borrowBook(selectedUserId, selectedBookId);
      showToast('success', 'Loan Issued', `Borrow #${created.borrowId} created.`);
      setIssueModal(false);
      await loadData();
    } catch (err) {
      showToast('error', 'Issue Failed', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setIssuing(false);
    }
  };

  const bookMap = new Map(books.map((b) => [b.bookId, b]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const filtered = borrows.filter((b) => {
    if (tab === 'active') return !b.returnDate;
    if (tab === 'returned') return Boolean(b.returnDate);
    return true;
  });

  const activeReservationsCount = reservations.filter(
    (r) => r.status === 'PENDING' || r.status === 'READY_FOR_PICKUP'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
            Digital Resource Circulation
          </p>
          <h1 className="text-4xl font-semibold text-slate-900 mt-1">
            {isAdmin ? 'Institutional Circulation' : 'My Borrowed Resources'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            7-day loan lifecycle with +7d policy-checked renewals, FIFO waitlist holds, and automated fine assessment.
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => {
              setSelectedUserId(users[0]?.id || user?.id || 0);
              setSelectedBookId(books.find((b) => b.availableCopies > 0)?.bookId || 0);
              setIssueModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-violet-700"
          >
            <Plus className="h-4 w-4" />
            Issue Loan (Admin)
          </button>
        )}
      </div>

      <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1">
        {(['active', 'returned', 'all'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition-all ${
              tab === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t} ({borrows.filter((b) => (t === 'active' ? !b.returnDate : t === 'returned' ? b.returnDate : true)).length})
          </button>
        ))}
        <button
          onClick={() => setTab('waitlist')}
          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
            tab === 'waitlist' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Waitlist &amp; Holds ({activeReservationsCount})
        </button>
      </div>

      {tab === 'waitlist' ? (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading reservations...</div>
          ) : reservations.length === 0 ? (
            <div className="p-12 text-center">
              <BookmarkCheck className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-base font-semibold text-slate-800">No waitlist reservations</p>
              <p className="mt-1 text-xs text-slate-500">
                Out-of-stock titles in the Digital Catalog can be reserved in FIFO queue order.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Hold ID</th>
                    <th className="px-5 py-3.5">Resource</th>
                    {isAdmin && <th className="px-5 py-3.5">Scholar</th>}
                    <th className="px-5 py-3.5">Queue / Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reservations.map((res) => {
                    const book = bookMap.get(res.bookId);
                    const holder = userMap.get(res.userId);
                    const ready = res.status === 'READY_FOR_PICKUP';
                    const pending = res.status === 'PENDING';
                    return (
                      <tr key={res.reservationId} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-600">
                          #{res.reservationId}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {book ? book.title : `Book #${res.bookId}`}
                          </p>
                          {book && <p className="text-xs text-slate-500">{book.author}</p>}
                        </td>
                        {isAdmin && (
                          <td className="px-5 py-4 text-xs font-medium text-slate-800">
                            {holder ? holder.username : `User #${res.userId}`}
                          </td>
                        )}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                ready
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : pending
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {res.status}
                            </span>
                            {res.queuePosition && (
                              <span className="font-mono text-xs text-indigo-700 font-semibold">
                                Queue #{res.queuePosition}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {(ready || (pending && (book?.availableCopies ?? 0) > 0)) && (
                            <button
                              onClick={() => handleClaim(res)}
                              disabled={claimingId === res.reservationId}
                              className="mr-2 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <BookmarkCheck className="h-3.5 w-3.5" />
                              {claimingId === res.reservationId ? 'Claiming...' : 'Claim & Checkout'}
                            </button>
                          )}
                          {(ready || pending) && (
                            <button
                              onClick={() => handleCancelReservation(res)}
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading circulation records...</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <BookCheck className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-base font-semibold text-slate-800">No circulation records in this view</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Loan ID</th>
                    <th className="px-5 py-3.5">Resource</th>
                    {isAdmin && <th className="px-5 py-3.5">Scholar</th>}
                    <th className="px-5 py-3.5">Issued</th>
                    <th className="px-5 py-3.5">Due / Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((loan) => {
                    const book = bookMap.get(loan.bookId);
                    const borrower = userMap.get(loan.userId);
                    const dueInfo = computeDueInfo(loan);
                    const renewals = loan.renewalCount || 0;
                    return (
                      <tr key={loan.borrowId} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-600">
                          #{loan.borrowId}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {book ? book.title : `Book #${loan.bookId}`}
                          </p>
                          {book && <p className="text-xs text-slate-500">{book.author}</p>}
                        </td>
                        {isAdmin && (
                          <td className="px-5 py-4 text-xs">
                            <span className="font-medium text-slate-800">
                              {borrower ? borrower.username : `User #${loan.userId}`}
                            </span>
                          </td>
                        )}
                        <td className="px-5 py-4 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {loan.issueDate}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                loan.returnDate
                                  ? 'bg-slate-100 text-slate-700'
                                  : dueInfo.isOverdue
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-sky-50 text-sky-700 border border-sky-200'
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {dueInfo.label}
                            </span>
                            {!loan.returnDate && (
                              <span className="text-[11px] text-slate-400">
                                Due {dueInfo.dueStr} {renewals > 0 ? `• Renewed (${renewals}/1)` : ''}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right space-x-2">
                          {!loan.returnDate ? (
                            <>
                              {renewals < 1 && (
                                <button
                                  onClick={() => handleRenew(loan)}
                                  disabled={renewingId === loan.borrowId}
                                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 transition-colors"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  {renewingId === loan.borrowId ? 'Renewing...' : 'Renew +7d'}
                                </button>
                              )}
                              <button
                                onClick={() => handleReturn(loan)}
                                disabled={returningId === loan.borrowId}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                {returningId === loan.borrowId ? 'Returning...' : 'Return Book'}
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 font-medium">Completed</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {issueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-semibold text-slate-900">Issue Digital Loan</h2>
              <button
                onClick={() => setIssueModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAdminIssue} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Scholar Account
                </label>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.username} (#{u.id} • {u.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Book Resource
                </label>
                <select
                  value={selectedBookId}
                  onChange={(e) => setSelectedBookId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                >
                  {books
                    .filter((b) => b.availableCopies > 0)
                    .map((b) => (
                      <option key={b.bookId} value={b.bookId}>
                        {b.title} ({b.availableCopies} left)
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIssueModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={issuing || !selectedBookId}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {issuing ? 'Issuing...' : 'Confirm Checkout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
