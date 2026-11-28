import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Library,
  ShieldCheck,
  ArrowRight,
  UserPlus,
  LogIn,
  Sparkles,
  BookOpenCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';

export function LoginPage() {
  const { isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(username, password);
        navigate('/dashboard');
      } else {
        await register(username, password);
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setError('Unable to reach API Gateway at http://localhost:8080. Ensure backend services are running.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900">
      {/* Editorial Left Panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 text-white overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.28),_transparent_48%),radial-gradient(circle_at_bottom_right,_rgba(245,158,11,0.18),_transparent_45%)]" />
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/25">
            <Library className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-2xl tracking-wide">Academic E-Library</p>
            <p className="text-xs uppercase tracking-widest text-indigo-300">
              Digital Resource Circulation System
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-900/50 px-3.5 py-1.5 text-xs text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            PS038 • Enterprise Academic E-Library & Circulation
          </div>
          <h1 className="font-display text-5xl leading-[1.08] text-white">
            Enterprise Academic E-Library &amp; Digital Resource Circulation.
          </h1>
          <p className="text-indigo-200/85 text-base leading-relaxed">
            Seamless digital catalog discovery, real-time borrowing lifecycle, automated overdue
            penalty assessment, and strict role-based security powered by Spring Cloud microservices.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="rounded-2xl border border-indigo-800/70 bg-indigo-950/60 p-4 backdrop-blur-xs">
              <ShieldCheck className="h-5 w-5 text-teal-400 mb-2" />
              <p className="text-sm font-semibold text-white">JWT &amp; Role Security</p>
              <p className="text-xs text-indigo-200/75 mt-1">
                Separate Scholar &amp; Librarian permissions enforced across every microservice.
              </p>
            </div>
            <div className="rounded-2xl border border-indigo-800/70 bg-indigo-950/60 p-4 backdrop-blur-xs">
              <BookOpenCheck className="h-5 w-5 text-amber-400 mb-2" />
              <p className="text-sm font-semibold text-white">Live Circulation</p>
              <p className="text-xs text-indigo-200/75 mt-1">
                7-day loan tracking with instant restock and $10/day overdue fine ledger.
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-indigo-300/70">
          Team PS38-S-54-04 • 24SDCS03A SOA Programming and Microservices
        </p>
      </div>

      {/* Auth Form Right Panel */}
      <div className="flex items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-amber-50/30 p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 justify-center mb-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Library className="h-5 w-5" />
            </div>
            <span className="font-display text-2xl text-slate-900">Academic E-Library</span>
          </div>

          <div className="rounded-2xl border border-indigo-100 bg-white p-8 shadow-xl shadow-indigo-950/5">
            <div className="flex rounded-xl bg-indigo-50/80 p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setFieldErrors({});
                }}
                className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-all ${
                  mode === 'login'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-indigo-900'
                }`}
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setFieldErrors({});
                }}
                className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-all ${
                  mode === 'register'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-indigo-900'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                Create Account
              </button>
            </div>

            <h2 className="text-3xl font-semibold text-slate-900">
              {mode === 'login' ? 'Welcome back' : 'Register scholar account'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === 'login'
                ? 'Sign in to access the Digital Catalog, Circulation & Fine Ledger.'
                : 'Self-registration provisions a standard USER scholar account.'}
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. admin or student"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                />
                {fieldErrors.username && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.username}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                />
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 transition-all"
              >
                {submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In to Portal' : 'Register Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
