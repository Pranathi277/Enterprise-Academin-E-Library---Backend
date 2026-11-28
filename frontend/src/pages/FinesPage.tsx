import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, ShieldOff, Calculator, Receipt, X } from 'lucide-react';
import { fineApi, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Fine, FineSummary } from '../types';

export function FinesPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [fines, setFines] = useState<Fine[]>([]);
  const [summary, setSummary] = useState<FineSummary | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [calcOpen, setCalcOpen] = useState(false);
  const [calcBorrowId, setCalcBorrowId] = useState(901);
  const [calcIssue, setCalcIssue] = useState('2026-09-01');
  const [calcReturn, setCalcReturn] = useState('2026-09-18');
  const [calculating, setCalculating] = useState(false);

  const loadFines = useCallback(async () => {
    setLoading(true);
    try {
      const [list, sum] = await Promise.all([
        fineApi.getAll(statusFilter === 'ALL' ? undefined : statusFilter),
        isAdmin ? fineApi.getSummary().catch(() => null) : Promise.resolve(null),
      ]);
      setFines(list);
      setSummary(sum);
    } catch (err) {
      showToast('error', 'Fine Ledger Error', err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast, statusFilter]);

  useEffect(() => {
    loadFines();
  }, [loadFines]);

  const handlePay = async (fine: Fine) => {
    if (!fine.fineId) return;
    setBusyId(fine.fineId);
    try {
      const updated = await fineApi.pay(fine.fineId);
      showToast('success', 'Fine Settled', `Fine #${updated.fineId} ($${updated.amount.toFixed(2)}) marked PAID.`);
      await loadFines();
    } catch (err) {
      showToast('error', 'Payment Failed', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  const handleWaive = async (fine: Fine) => {
    if (!fine.fineId) return;
    setBusyId(fine.fineId);
    try {
      const updated = await fineApi.waive(fine.fineId);
      showToast('info', 'Fine Waived (Admin)', `Fine #${updated.fineId} has been waived.`);
      await loadFines();
    } catch (err) {
      showToast('error', 'Waive Failed', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCalculating(true);
    try {
      const res = await fineApi.calculate(calcBorrowId, calcIssue, calcReturn, user?.id);
      showToast(
        res.amount > 0 ? 'warning' : 'success',
        `Assessment Result: ${res.status}`,
        `Borrow #${res.borrowId} → $${res.amount.toFixed(2)}`
      );
      setCalcOpen(false);
      await loadFines();
    } catch (err) {
      showToast('error', 'Calculation Error', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setCalculating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
            Overdue Penalty &amp; Settlement Ledger
          </p>
          <h1 className="text-4xl font-semibold text-slate-900 mt-1">Fine &amp; Penalty Ledger</h1>
          <p className="text-sm text-slate-500 mt-1">
            7-day grace window, $10/day overdue penalty engine with idempotent upsert &amp; settlement.
          </p>
        </div>

        <button
          onClick={() => setCalcOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-violet-700"
        >
          <Calculator className="h-4 w-4" />
          Assess / Simulate Fine
        </button>
      </div>

      {isAdmin && summary && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <p className="text-xs font-semibold uppercase text-amber-800">Outstanding Unpaid</p>
            <p className="mt-2 text-3xl font-bold text-amber-950">
              ${summary.totalUnpaidAmount.toFixed(2)}
            </p>
            <p className="text-xs text-amber-700 mt-1">{summary.unpaidCount} unpaid record(s)</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-xs font-semibold uppercase text-emerald-800">Collected Revenue</p>
            <p className="mt-2 text-3xl font-bold text-emerald-950">
              ${summary.totalCollectedAmount.toFixed(2)}
            </p>
            <p className="text-xs text-emerald-700 mt-1">{summary.paidCount} paid record(s)</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase text-slate-500">Admin Waived</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              ${summary.totalWaivedAmount.toFixed(2)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Policy: {summary.borrowingDays}d free • ${summary.finePerDay}/day
            </p>
          </div>
        </div>
      )}

      {/* Status Filter */}
      <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
        {['ALL', 'UNPAID', 'PAID', 'WAIVED'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
              statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Ledger Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading fine ledger...</div>
        ) : fines.length === 0 ? (
          <div className="p-12 text-center">
            <Receipt className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-base font-semibold text-slate-800">No fine records match this filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Fine ID</th>
                  <th className="px-5 py-3.5">Borrow Ref</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fines.map((fine) => (
                  <tr key={fine.fineId ?? fine.borrowId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-600">
                      #{fine.fineId}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-700">
                      Borrow #{fine.borrowId}
                      {fine.userId ? ` (User #${fine.userId})` : ''}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      ${fine.amount.toFixed(2)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          fine.status === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : fine.status === 'WAIVED'
                              ? 'bg-slate-100 text-slate-700 border border-slate-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {fine.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right space-x-2">
                      {fine.status === 'UNPAID' && fine.fineId && (
                        <>
                          <button
                            onClick={() => handlePay(fine)}
                            disabled={busyId === fine.fineId}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Pay Fine
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => handleWaive(fine)}
                              disabled={busyId === fine.fineId}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              <ShieldOff className="h-3.5 w-3.5" />
                              Waive
                            </button>
                          )}
                        </>
                      )}
                      {fine.status !== 'UNPAID' && (
                        <span className="text-xs text-slate-400 font-medium">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Calculator Modal */}
      {calcOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-semibold text-slate-900">Fine Assessment Engine</h2>
              <button
                onClick={() => setCalcOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCalculate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Borrow ID
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={calcBorrowId}
                  onChange={(e) => setCalcBorrowId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    required
                    value={calcIssue}
                    onChange={(e) => setCalcIssue(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                    Return Date
                  </label>
                  <input
                    type="date"
                    required
                    value={calcReturn}
                    onChange={(e) => setCalcReturn(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
                Grace period: 7 days from issue date. Every day overdue incurs a $10.00 fine.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCalcOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={calculating}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {calculating ? 'Calculating...' : 'Run Fine Engine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
