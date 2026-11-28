import React, { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Calendar, Clock, Plus, X, BookCheck } from 'lucide-react';
import { authApi, bookApi, borrowApi, fineApi, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Book, Borrow, User } from '../types';

function computeDueInfo(issueDateStr: string, returnDateStr: string | null) {
  const issue = new Date(issueDateStr + 'T00:00:00');
  const due = new Date(issue);
  due.setDate(due.getDate() + 7);
  const dueStr = due.toISOString().slice(0, 10);

  if (returnDateStr) {
    return { dueStr, isOverdue: false, label: `Returned ${returnDateStr}` };
  }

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
  const [books, setBooks] = useState<Book[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [tab, setTab] = useState<'active' | 'returned' | 'all'>('active');
  const [loading, setLoading] = useState(true);
  const [returningId, setReturningId] = useState<number | null>(null);

  const [issueModal, setIssueModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number>(0);
  const [selectedBookId, setSelectedBookId] = useState<number>(0);
  const [issuing, setIssuing] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [borrowList, bookList, userList] = await Promise.all([
        isAdmin ? borrowApi.getAll() : borrowApi.getByUser(user.id),
        bookApi.getAll(),
        isAdmin ? authApi.getUsers().catch(() => []) : Promise.resolve([]),
      ]);
      setBorrows(borrowList);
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
          'Book inventory restocked cleanly with no overdue penalty.'
        );
      }
      await loadData();
    } catch (err) {
      showToast('error', 'Return Failed', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setReturningId(null);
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
            7-day loan lifecycle integrated with real-time inventory restocking and automated fine assessment.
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

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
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
      </div>

      {/* Table */}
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
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((loan) => {
                  const book = bookMap.get(loan.bookId);
                  const borrower = userMap.get(loan.userId);
                  const dueInfo = computeDueInfo(loan.issueDate, loan.returnDate);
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
                            <span className="text-[11px] text-slate-400">Due {dueInfo.dueStr}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {!loan.returnDate ? (
                          <button
                            onClick={() => handleReturn(loan)}
                            disabled={returningId === loan.borrowId}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            {returningId === loan.borrowId ? 'Returning...' : 'Return Book'}
                          </button>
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

      {/* Admin Issue Modal */}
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
