import { useState } from 'react';
import { KeyRound, ShieldCheck, Send, Copy, Check } from 'lucide-react';
import { gatewayApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatRemainingTime } from '../utils/jwt';

export function ProfilePage() {
  const { user, token, decodedJwt } = useAuth();
  const [copied, setCopied] = useState(false);
  const [probeResult, setProbeResult] = useState<{
    endpoint: string;
    status: number;
    correlationId: string | null;
    body: unknown;
  } | null>(null);

  const copyToken = () => {
    if (!token) return;
    navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const runProbe = async (method: string, path: string) => {
    const res = await gatewayApi.rawProbe(path, method);
    setProbeResult({
      endpoint: `${method} ${path}`,
      status: res.status,
      correlationId: res.correlationId,
      body: res.body,
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Security &amp; Token Diagnostics
        </p>
        <h1 className="text-4xl font-semibold text-slate-900 mt-1">JWT &amp; RBAC Inspector</h1>
        <p className="text-sm text-slate-500 mt-1">
          Inspect live HMAC-SHA256 JWT claims and test role-based access enforcement across protected endpoints.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Token Claims */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-600" />
              <h2 className="text-2xl font-semibold text-slate-900">Active JWT Session</h2>
            </div>
            <button
              onClick={copyToken}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Bearer'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <span className="text-slate-400 block">Subject (sub)</span>
              <span className="font-mono font-semibold text-slate-900">{user?.username}</span>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <span className="text-slate-400 block">Role Claim</span>
              <span className="font-mono font-semibold text-slate-900">{user?.role}</span>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <span className="text-slate-400 block">User ID Claim</span>
              <span className="font-mono font-semibold text-slate-900">#{user?.id}</span>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <span className="text-slate-400 block">Time Remaining</span>
              <span className="font-mono font-semibold text-emerald-700">
                {formatRemainingTime(decodedJwt?.exp)}
              </span>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-1.5">Decoded Payload</p>
            <pre className="rounded-xl bg-slate-950 text-emerald-300 p-4 text-xs overflow-x-auto">
              {JSON.stringify(decodedJwt, null, 2)}
            </pre>
          </div>
        </div>

        {/* Live RBAC Probe */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="text-2xl font-semibold text-slate-900">Live RBAC Endpoint Tester</h2>
          </div>
          <p className="text-xs text-slate-500">
            Fire live requests via API Gateway (<code className="font-mono">:8080</code>) with your current JWT to verify
            authorization rules and <code className="font-mono">X-Correlation-Id</code> tracing.
          </p>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              onClick={() => runProbe('GET', '/books')}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span>GET /books (USER + ADMIN)</span>
              <Send className="h-3.5 w-3.5 text-slate-400" />
            </button>
            <button
              onClick={() => runProbe('GET', '/auth/users')}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span>GET /auth/users (ADMIN only)</span>
              <Send className="h-3.5 w-3.5 text-slate-400" />
            </button>
            <button
              onClick={() => runProbe('GET', '/fines/summary')}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span>GET /fines/summary (ADMIN only)</span>
              <Send className="h-3.5 w-3.5 text-slate-400" />
            </button>
            <button
              onClick={() => runProbe('DELETE', '/books/999999')}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span>DELETE /books/999999 (ADMIN)</span>
              <Send className="h-3.5 w-3.5 text-slate-400" />
            </button>
          </div>

          {probeResult && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-slate-700">{probeResult.endpoint}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono font-semibold ${
                    probeResult.status < 300
                      ? 'bg-emerald-50 text-emerald-700'
                      : probeResult.status === 403
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  HTTP {probeResult.status}
                </span>
              </div>
              {probeResult.correlationId && (
                <p className="text-[11px] font-mono text-slate-500">
                  X-Correlation-Id: {probeResult.correlationId}
                </p>
              )}
              <pre className="rounded-xl bg-slate-950 text-slate-200 p-4 text-xs max-h-60 overflow-auto">
                {JSON.stringify(probeResult.body, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
