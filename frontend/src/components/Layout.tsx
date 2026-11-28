import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  LayoutDashboard,
  ArrowLeftRight,
  Receipt,
  ShieldCheck,
  KeyRound,
  LogOut,
  Library,
  Menu,
  X,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatRemainingTime } from '../utils/jwt';

export function Layout() {
  const { user, isAdmin, decodedJwt, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [remaining, setRemaining] = useState(() => formatRemainingTime(decodedJwt?.exp));

  useEffect(() => {
    setRemaining(formatRemainingTime(decodedJwt?.exp));
    const timer = setInterval(() => {
      setRemaining(formatRemainingTime(decodedJwt?.exp));
    }, 1000);
    return () => clearInterval(timer);
  }, [decodedJwt?.exp]);

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, adminOnly: false },
    { to: '/catalog', label: 'Digital Catalog', icon: BookOpen, adminOnly: false },
    { to: '/borrows', label: 'Circulation & Loans', icon: ArrowLeftRight, adminOnly: false },
    { to: '/fines', label: 'Fine Ledger', icon: Receipt, adminOnly: false },
    { to: '/admin', label: 'Admin & Governance', icon: ShieldCheck, adminOnly: true },
    { to: '/profile', label: 'JWT & Security', icon: KeyRound, adminOnly: false },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 text-slate-200 px-4 py-6 border-r border-indigo-900/50">
      <div>
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/20">
            <Library className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-xl text-white tracking-wide block leading-none">
              Academic E-Library
            </span>
            <span className="text-[10px] uppercase tracking-widest text-indigo-300 mt-0.5 block">
              Resource Circulation • PS038
            </span>
          </div>
        </div>

        <nav className="space-y-1.5">
          {navItems
            .filter((item) => !item.adminOnly || isAdmin)
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-950/50'
                        : 'text-indigo-200/75 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.adminOnly && (
                    <span className="ml-auto rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-400/30">
                      ADMIN
                    </span>
                  )}
                </NavLink>
              );
            })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-indigo-900/60 pt-4">
        <div className="rounded-xl bg-indigo-950/70 border border-indigo-800/60 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white truncate">{user?.username}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                isAdmin
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                  : 'bg-teal-400/20 text-teal-300 border border-teal-400/30'
              }`}
            >
              {user?.role}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-indigo-300">
            <Clock className="h-3.5 w-3.5 text-indigo-400" />
            <span>JWT TTL:</span>
            <span className="font-mono text-white">{remaining}</span>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-800/70 bg-indigo-950/60 px-3.5 py-2 text-sm font-medium text-indigo-200 hover:bg-rose-950/70 hover:text-rose-200 hover:border-rose-800/70 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-indigo-50/40 to-amber-50/30">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative z-50 w-68 h-full">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-indigo-300 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-indigo-100 bg-white/85 backdrop-blur-md px-4 lg:px-8 h-16">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-indigo-50"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-medium text-slate-600 hidden sm:inline">
              PS038 • Enterprise Academic E-Library & Digital Resource Circulation System
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {isAdmin ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Gateway :8080
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-1 font-medium text-indigo-700">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                Scholar Portal
              </span>
            )}
            <span className="hidden sm:inline font-mono text-slate-500 bg-slate-100 rounded-md px-2 py-0.5">
              ID #{user?.id}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
