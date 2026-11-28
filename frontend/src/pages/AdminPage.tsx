import React, { useCallback, useEffect, useState } from 'react';
import { Users, UserPlus, Activity, ShieldCheck } from 'lucide-react';
import { authApi, gatewayApi, ApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { User } from '../types';

export function AdminPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState<string>('Checking...');
  const [loading, setLoading] = useState(true);

  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'USER' | 'ADMIN'>('USER');
  const [creating, setCreating] = useState(false);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [userList, health] = await Promise.all([
        authApi.getUsers(),
        gatewayApi.health().catch(() => ({ status: 'DOWN' })),
      ]);
      setUsers(userList);
      setGatewayStatus(health.status);
    } catch (err) {
      showToast('error', 'Admin Load Failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await authApi.createUserByAdmin(newUsername, newPassword, newRole);
      showToast('success', 'User Provisioned', `${created.username} created with role ${created.role}`);
      setNewUsername('');
      setNewPassword('');
      await loadAdminData();
    } catch (err) {
      showToast('error', 'Provisioning Failed', err instanceof ApiError ? err.message : 'Error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">
          ADMIN-ONLY CONTROL PLANE
        </p>
        <h1 className="text-4xl font-semibold text-slate-900 mt-1">
          User Directory & System Governance
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Protected by both React Role Guard and Spring Security <code className="text-xs">hasRole('ADMIN')</code>.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Provision User Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <UserPlus className="h-5 w-5 text-slate-700" />
            <h2 className="text-2xl font-semibold text-slate-900">Provision Account</h2>
          </div>
          <form onSubmit={handleCreateUser} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Username
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Role
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'USER' | 'ADMIN')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              >
                <option value="USER">USER (Scholar)</option>
                <option value="ADMIN">ADMIN (Librarian)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Institutional User'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 font-medium">
              <Activity className="h-4 w-4 text-emerald-500" />
              API Gateway Actuator
            </span>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-700">
              {gatewayStatus}
            </span>
          </div>
        </div>

        {/* Users Table */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-slate-700" />
              <h2 className="text-2xl font-semibold text-slate-900">Registered Accounts</h2>
            </div>
            <span className="text-xs font-mono text-slate-500">{users.length} total</span>
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading directory...</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">User ID</th>
                  <th className="px-6 py-3">Username</th>
                  <th className="px-6 py-3">Assigned Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600">#{u.id}</td>
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{u.username}</td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.role === 'ADMIN'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {u.role}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
