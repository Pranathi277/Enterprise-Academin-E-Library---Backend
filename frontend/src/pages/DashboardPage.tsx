import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ArrowLeftRight,
  Receipt,
  AlertTriangle,
  ArrowUpRight,
  Layers,
  CheckCircle2,
  BookCheck,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { bookApi, borrowApi, fineApi, gatewayApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Book, Borrow, Fine, GatewayRegistryStatus } from '../types';

export function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [books, setBooks] = useState<Book[]>([]);
  const [borrows, setBorrows] = useState<Borrow[]>([]);
  const [fines, setFines] = useState<Fine[]>([]);
  const [gatewayUp, setGatewayUp] = useState<boolean | null>(null);
  const [registry, setRegistry] = useState<GatewayRegistryStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const [booksData, borrowsData, finesData, health, reg] = await Promise.all([
          bookApi.getAll(),
          isAdmin ? borrowApi.getAll() : user ? borrowApi.getByUser(user.id) : Promise.resolve([]),
          isAdmin ? fineApi.getAll() : user ? fineApi.getByUser(user.id) : Promise.resolve([]),
          isAdmin ? gatewayApi.health().catch(() => null) : Promise.resolve(null),
          isAdmin ? gatewayApi.services().catch(() => null) : Promise.resolve(null),
        ]);
        if (!active) return;
        setBooks(booksData);
        setBorrows(borrowsData);
        setFines(finesData);
        setGatewayUp(health ? health.status === 'UP' : null);
        setRegistry(reg);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [isAdmin, user]);

  const totalCopies = books.reduce((sum, b) => sum + b.availableCopies, 0);
  const activeBorrows = borrows.filter((b) => !b.returnDate);
  const returnedBorrows = borrows.filter((b) => Boolean(b.returnDate));
  const unpaidFines = fines.filter((f) => f.status === 'UNPAID');
  const unpaidAmount = unpaidFines.reduce((sum, f) => sum + f.amount, 0);

  const bookMap = new Map(books.map((b) => [b.bookId, b]));

  return (
    <div className="space-y-8">
      <div
        className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white shadow-lg ${
          isAdmin
            ? 'bg-gradient-to-r from-indigo-950 via-indigo-800 to-violet-900 shadow-indigo-950/15'
            : 'bg-gradient-to-r from-indigo-950 via-blue-900 to-teal-800 shadow-blue-950/15'
        }`}
      >
        <div className="absolute right-0 top-0 h-56 w-56 -translate-y-16 translate-x-12 rounded-full bg-amber-400/15 blur-2xl" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {isAdmin ? 'Librarian & Administrator Control Center' : 'Scholar Resource Circulation Portal'}
            </span>
            <h1 className="text-4xl sm:text-5xl font-semibold text-white mt-3">
              Welcome, {user?.username}
            </h1>
            <p className="text-sm text-indigo-100/85 mt-1.5 max-w-2xl">
              {isAdmin
                ? 'Manage the Enterprise Academic E-Library catalog, monitor circulation workflows, settle fines, and inspect microservice health.'
                : 'Explore academic digital resources, track your 7-day active loans, and manage fine settlements in one place.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm hover:bg-amber-300 transition-colors"
            >
              Browse Catalog
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-indigo-100 border-t-4 border-t-indigo-600 bg-white p-5 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Catalog Titles
            </span>
            <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : books.length}
          </p>
          <p className="mt-1 text-xs text-indigo-700 font-medium">{totalCopies} total available copies</p>
        </div>

        <div className="rounded-2xl border border-sky-100 border-t-4 border-t-sky-500 bg-white p-5 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {isAdmin ? 'Active Loans' : 'My Active Loans'}
            </span>
            <span className="rounded-lg bg-sky-50 p-2 text-sky-600">
              <ArrowLeftRight className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : activeBorrows.length}
          </p>
          <p className="mt-1 text-xs text-sky-700 font-medium">{borrows.length} total transactions</p>
        </div>

        <div className="rounded-2xl border border-amber-100 border-t-4 border-t-amber-500 bg-white p-5 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Unpaid Fines
            </span>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <Receipt className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? '—' : `$${unpaidAmount.toFixed(2)}`}
          </p>
          <p className="mt-1 text-xs text-amber-700 font-medium">{unpaidFines.length} pending settlement(s)</p>
        </div>

        {isAdmin ? (
          <div className="rounded-2xl border border-emerald-100 border-t-4 border-t-emerald-500 bg-white p-5 shadow-xs hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Gateway &amp; Discovery
              </span>
              <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                <Layers className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <CheckCircle2 className={`h-6 w-6 ${gatewayUp ? 'text-emerald-500' : 'text-amber-500'}`} />
              <span className="text-xl font-bold text-slate-900">
                {gatewayUp === null ? 'Checking...' : gatewayUp ? 'Healthy' : 'Degraded'}
              </span>
            </div>
            <p className="mt-1 text-xs text-emerald-700 font-medium">
              {registry
                ? `${registry.registeredServicesCount} services • ${registry.routesCount} gateway routes`
                : 'Eureka + 5 routed services'}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-teal-100 border-t-4 border-t-teal-500 bg-white p-5 shadow-xs hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Completed Returns
              </span>
              <span className="rounded-lg bg-teal-50 p-2 text-teal-600">
                <BookCheck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {loading ? '—' : returnedBorrows.length}
            </p>
            <p className="mt-1 text-xs text-teal-700 font-medium">7-day standard loan window</p>
          </div>
        )}
      </div>

      {unpaidAmount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-amber-50 px-5 py-4 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-rose-950">
                Outstanding Late Penalties: ${unpaidAmount.toFixed(2)}
              </p>
              <p className="text-xs text-rose-800 mt-0.5">
                {unpaidFines.length} unpaid fine record(s) require settlement in the Fine Ledger.
              </p>
            </div>
          </div>
          <Link
            to="/fines"
            className="shrink-0 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors"
          >
            Resolve Fines
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-indigo-100 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-semibold text-slate-900">Active Circulation</h2>
            <Link to="/borrows" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800">
              View all →
            </Link>
          </div>
          {activeBorrows.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 py-10 text-center">
              <p className="text-sm text-slate-500">
                No active loans right now. Visit the Digital Catalog to borrow a resource.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activeBorrows.slice(0, 5).map((loan) => {
                const book = bookMap.get(loan.bookId);
                return (
                  <div key={loan.borrowId} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {book ? book.title : `Book #${loan.bookId}`}
                      </p>
                      <p className="text-xs text-slate-500">
                        Loan #{loan.borrowId} • User #{loan.userId} • Issued {loan.issueDate}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-1 text-xs font-semibold text-sky-700">
                      Active
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {isAdmin ? (
          <div className="rounded-2xl border border-indigo-100 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-slate-900">Service Mesh</h2>
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                Admin Only
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { name: 'Eureka Discovery Server', port: '8761', desc: 'Service Registry', color: 'border-l-violet-500' },
                { name: 'API Gateway (WebFlux)', port: '8080', desc: 'JWT Edge & Routing', color: 'border-l-indigo-500' },
                { name: 'Auth Service', port: '8090', desc: 'auth_db • BCrypt + JWT', color: 'border-l-emerald-500' },
                { name: 'Book Service', port: '8081', desc: 'book_db • Catalog & Stock', color: 'border-l-sky-500' },
                { name: 'Borrow Service', port: '8082', desc: 'borrow_db • Saga Loans', color: 'border-l-teal-500' },
                { name: 'Fine Service', port: '8083', desc: 'fine_db • Penalty Engine', color: 'border-l-amber-500' },
              ].map((svc) => (
                <div
                  key={svc.name}
                  className={`flex items-center justify-between rounded-xl border border-slate-100 border-l-4 ${svc.color} bg-slate-50/80 px-3.5 py-2.5`}
                >
                  <div>
                    <p className="font-semibold text-slate-800">{svc.name}</p>
                    <p className="text-[11px] text-slate-500">{svc.desc}</p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-md px-2 py-0.5">
                    :{svc.port}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-indigo-100 bg-white p-6 shadow-xs space-y-4">
            <h2 className="text-2xl font-semibold text-slate-900">Circulation Guidelines</h2>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5">
                <p className="font-semibold text-indigo-950 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-indigo-600" />
                  7-Day Standard Borrowing Window
                </p>
                <p className="text-indigo-800/80 mt-1">
                  Return digital resources within 7 days of checkout to avoid overdue charges.
                </p>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3.5">
                <p className="font-semibold text-amber-950 flex items-center gap-1.5">
                  <Receipt className="h-3.5 w-3.5 text-amber-600" />
                  Overdue Penalty: $10.00 / Day
                </p>
                <p className="text-amber-800/80 mt-1">
                  Late returns automatically assess fines that can be settled in the Fine Ledger.
                </p>
              </div>
              <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-3.5">
                <p className="font-semibold text-teal-950 flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-teal-600" />
                  One Active Copy Per Title
                </p>
                <p className="text-teal-800/80 mt-1">
                  Concurrent duplicate loans for the same resource are prevented for fair access.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
