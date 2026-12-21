
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Plane, Users, Wrench, Package, ShieldCheck, Bell, LogOut,
  Activity, LayoutDashboard, RefreshCw, Database, AlertTriangle,
  Clock3, BarChart3, Settings, FileText, Menu, X, ChevronRight,
  CheckCircle2, CircleAlert,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../service/api';

interface MaintenanceItem {
  _id: string;
  count: number;
  hours?: number;
  workloadHours?: number;
}

interface ActivityItem {
  action?: string;
  resourceType?: string;
  resourceId?: string;
  result?: string;
  occurredAt?: string;
  createdAt?: string;
  actorRole?: string;
}

interface AircraftMonitorItem {
  _id: string;
  resourceCode: string;
  category: string;
  availabilityStatus: string;
  maintenanceStatus: string;
  recordClassification: string;
  lastUpdatedAt?: string;
  updatedAt?: string;
}

interface CriticalNotification {
  _id: string;
  severity: string;
  title: string;
  message: string;
  isRead: boolean;
  isActive: boolean;
  createdAt?: string;
}

interface PlatformStats {
  total: number;
  pending: number;
  active: number;
  rejected: number;
  suspended: number;
}

interface Overview {
  resources: {
    aircraft: {
      total: number;
      available: number;
      availabilityPercent: number;
    };
    crew: {
      total: number;
      available: number;
      availabilityPercent: number;
    };
    maintenance: MaintenanceItem[];
    inventory: {
      items: number;
      lowStock: number;
    };
  };
  activeDataSources: number;
  unreadAlerts: number;
  recentActivity: ActivityItem[];
  lastSyncedAt: string;
  classification: string;
}

interface Analytics {
  aircraftByStatus: { _id: string; count: number }[];
  maintenanceByStatus: MaintenanceItem[];
  inventory: {
    itemCode: string;
    category: string;
    availableQuantity: number;
    minimumThreshold: number;
  }[];
}

interface AuditVerification {
  valid: boolean;
  verified: number;
  legacyUnverified: number;
  total: number;
  message?: string;
  reason?: string;
  failedRecordId?: string;
}

const COLORS = ['#22d3ee', '#34d399', '#f59e0b', '#f87171', '#a78bfa'];
const SEEN_ALERTS_KEY = 'aeroopt:critical-alerts-dismissed:v2';

function formatDate(value?: string) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleString();
}

function getSeenAlertIds(): string[] {
  try {
    const stored = localStorage.getItem(SEEN_ALERTS_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSeenAlertId(id: string) {
  try {
    const ids = getSeenAlertIds();
    if (!ids.includes(id)) {
      localStorage.setItem(
        SEEN_ALERTS_KEY,
        JSON.stringify([...ids, id].slice(-100)),
      );
    }
  } catch {
    // Ignore unavailable browser storage.
  }
}

function StatCard({
  title, value, subtitle, icon: Icon, accent,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: typeof Plane;
  accent: string;
}) {
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-sky-400/15 bg-slate-950/75 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.22)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-sky-300/40">
      <div
        className="absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-10 blur-2xl"
        style={{ background: accent }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-400">{title}</p>
          <h3 className="mt-3 text-3xl font-bold tracking-tight text-white">
            {value}
          </h3>
          <p className="mt-2 text-xs text-slate-400">{subtitle}</p>
        </div>
        <div
          className="rounded-xl border border-white/5 p-3"
          style={{ background: `${accent}18` }}
        >
          <Icon className="h-6 w-6" style={{ color: accent }} />
        </div>
      </div>
    </article>
  );
}

function Panel({
  title, subtitle, icon: Icon, children, action,
}: {
  title: string;
  subtitle?: string;
  icon: typeof Plane;
  children: ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-sky-400/15 bg-slate-950/75 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.2)] backdrop-blur-xl">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-sky-400/10 p-2">
            <Icon className="h-5 w-5 text-sky-300" />
          </div>
          <div>
            <h3 className="font-semibold text-white">{title}</h3>
            {subtitle && (
              <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const isSystemAdmin = user?.role === 'system_admin';

  const [overview, setOverview] = useState<Overview | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [auditVerification, setAuditVerification] =
    useState<AuditVerification | null>(null);
  const [aircraftRecords, setAircraftRecords] =
    useState<AircraftMonitorItem[]>([]);
  const [aircraftTotal, setAircraftTotal] = useState(0);
  const [aircraftMonitorError, setAircraftMonitorError] = useState('');

  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [apiStatus, setApiStatus] = useState('Checking...');
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [criticalPopup, setCriticalPopup] =
    useState<CriticalNotification | null>(null);

  const alertFetchInProgress = useRef(false);
  const refreshInProgress = useRef(false);

  const loadDashboard = useCallback(async (manual = false) => {
    if (refreshInProgress.current) return;

    refreshInProgress.current = true;

    if (manual) setRefreshing(true);
    else setLoading(true);

    setError('');

    try {
      // System Admin receives platform-level statistics only.
      // No organisation-specific operational endpoints are called.
      if (isSystemAdmin) {
        const response = await api.get('/organisations/stats');

        setPlatformStats(response.data.data);
        setApiStatus('Connected');
        return;
      }

      const [overviewResponse, analyticsResponse] = await Promise.all([
        api.get('/dashboard/overview'),
        api.get('/dashboard/analytics'),
      ]);

      setOverview(overviewResponse.data.data);
      setAnalytics(analyticsResponse.data.data);
      setApiStatus('Connected');

      try {
        const aircraftResponse = await api.get('/resources/aircraft', {
          params: { page: 1, limit: 10 },
        });

        setAircraftRecords(aircraftResponse.data.data ?? []);
        setAircraftTotal(aircraftResponse.data.meta?.total ?? 0);
        setAircraftMonitorError('');
      } catch {
        setAircraftMonitorError(
          'Aircraft monitoring data is unavailable. Please retry.',
        );
      }

      try {
        const auditResponse = await api.get('/governance/audit/verify');
        setAuditVerification(auditResponse.data.data);
      } catch {
        setAuditVerification(null);
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to load dashboard data. Please try again.',
      );
      setApiStatus('Unavailable');
    } finally {
      setLoading(false);
      setRefreshing(false);
      refreshInProgress.current = false;
    }
  }, [isSystemAdmin]);

  const checkCriticalAlerts = useCallback(async () => {
    if (
      isSystemAdmin ||
      alertFetchInProgress.current ||
      criticalPopup
    ) return;

    alertFetchInProgress.current = true;

    try {
      const response = await api.get('/notifications');
      const notifications: CriticalNotification[] =
        response.data.data ?? [];

      const seenIds = getSeenAlertIds();

      const criticalAlerts = notifications
        .filter((item) =>
          item.severity?.toLowerCase() === 'critical' &&
          item.isActive === true &&
          !seenIds.includes(item._id)
        )
        .sort((a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
        );

      if (criticalAlerts.length > 0) {
        setCriticalPopup(criticalAlerts[0]);
      }
    } catch (err) {
      console.error('Critical alert check failed:', err);
    } finally {
      alertFetchInProgress.current = false;
    }
  }, [criticalPopup, isSystemAdmin]);

  useEffect(() => {
    loadDashboard();

    const refreshInterval = window.setInterval(() => {
      loadDashboard(true);
    }, 10000);

    return () => window.clearInterval(refreshInterval);
  }, [loadDashboard]);

  useEffect(() => {
    if (isSystemAdmin) return;

    checkCriticalAlerts();

    const alertInterval = window.setInterval(() => {
      checkCriticalAlerts();
    }, 10000);

    return () => window.clearInterval(alertInterval);
  }, [checkCriticalAlerts, isSystemAdmin]);

  function handleDismissCriticalAlert() {
    if (criticalPopup) {
      saveSeenAlertId(criticalPopup._id);
    }
    setCriticalPopup(null);
  }

  function handleViewCriticalAlert() {
    if (criticalPopup) {
      saveSeenAlertId(criticalPopup._id);
    }
    setCriticalPopup(null);
    navigate('/notifications');
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'Arjun';

  const aircraft = overview?.resources.aircraft;
  const crew = overview?.resources.crew;
  const inventory = overview?.resources.inventory;

  const maintenanceChart =
    overview?.resources.maintenance.map((item) => ({
      status: item._id || 'Unknown',
      records: item.count,
      hours: item.hours ?? item.workloadHours ?? 0,
    })) ?? [];

  const aircraftChart =
    analytics?.aircraftByStatus.map((item) => ({
      name: (item._id || 'Unknown').replace(/_/g, ' '),
      value: item.count,
    })) ?? [];

  const lowStockItems =
    analytics?.inventory.filter(
      (item) => item.availableQuantity <= item.minimumThreshold,
    ) ?? [];

  const availableAircraftCount = aircraftRecords.filter(
    (item) => item.availabilityStatus === 'available',
  ).length;

  const unavailableAircraftCount = aircraftRecords.filter(
    (item) => item.availabilityStatus === 'unavailable',
  ).length;

  const maintenanceAlertCount = aircraftRecords.filter(
    (item) =>
      item.maintenanceStatus === 'overdue' ||
      item.maintenanceStatus === 'in_progress',
  ).length;

  const navigation = [
    { label: 'Dashboard', icon: LayoutDashboard, active: true },
    { label: 'Fleet Management', icon: Plane },
    { label: 'Crew Management', icon: Users },
    { label: 'Maintenance', icon: Wrench },
    { label: 'Inventory', icon: Package },
    { label: 'Governance', icon: ShieldCheck },
    { label: 'Analytics', icon: BarChart3 },
    { label: 'Reports', icon: FileText },
    { label: 'Notifications', icon: Bell },
    { label: 'Settings', icon: Settings },
  ];

  function handleNavigation(label: string) {
    const routes: Record<string, string> = {
      Dashboard: '/dashboard',
      'Fleet Management': '/fleet',
      'Crew Management': '/crew',
      Maintenance: '/maintenance',
      Inventory: '/inventory',
      Governance: '/governance',
      Analytics: '/analytics',
      Reports: '/reports',
      Notifications: '/notifications',
      Settings: '/settings',
    };

    const route = routes[label];
    if (route) navigate(route);
    setMobileMenuOpen(false);
  }

  // =========================================================
  // SYSTEM ADMIN PLATFORM DASHBOARD
  // =========================================================

  if (isSystemAdmin) {
    return (
      <main className="min-h-screen bg-[#030b18] text-slate-100">
        <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(14,116,144,0.16),transparent_38%)]">
          <header className="flex min-h-16 items-center justify-between border-b border-sky-400/10 bg-[#061326]/90 px-5 sm:px-8">
            <div className="flex items-center gap-3">
              <img
                src="/aeroopt-logo.webp"
                alt="AeroOpt AI"
                className="h-12 w-16 object-contain"
              />
              <div>
                <h1 className="font-bold text-white">
                  Platform Command Center
                </h1>
                <p className="text-xs text-slate-500">
                  System Administration
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-emerald-300 sm:block">
                ● {apiStatus}
              </span>
              <span className="hidden text-sm text-slate-300 sm:block">
                {user?.name} · System Admin
              </span>
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-lg border border-rose-400/20 px-3 py-2 text-sm text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
              >
                <LogOut className="mr-2 inline h-4 w-4" />
                {loggingOut ? 'Signing out...' : 'Logout'}
              </button>
            </div>
          </header>

          <div className="mx-auto max-w-7xl space-y-7 p-5 sm:p-8">
            <section
              className="relative overflow-hidden rounded-3xl border border-sky-300/20 bg-[#0a1d35] p-8 shadow-xl sm:p-12"
              style={{
                backgroundImage:
                  "linear-gradient(90deg,rgba(3,11,24,.97),rgba(3,11,24,.65)),url('/fighter-jet-bg.jpg')",
                backgroundPosition: 'center',
                backgroundSize: 'cover',
              }}
            >
              <div className="relative">
                <span className="rounded-full border border-sky-300/20 bg-sky-300/10 px-3 py-1 text-xs text-sky-200">
                  PLATFORM ADMINISTRATION
                </span>
                <h2 className="mt-5 text-3xl font-bold text-white sm:text-5xl">
                  Hello {firstName} 👋
                </h2>
                <p className="mt-3 max-w-xl text-sm text-slate-300 sm:text-base">
                  Manage aviation organisations, review applications and
                  monitor the AeroOpt AI platform from one central command
                  center.
                </p>

                <button
                  onClick={() => loadDashboard(true)}
                  disabled={loading || refreshing}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl border border-sky-300/30 bg-sky-400/10 px-4 py-2.5 text-sm font-semibold text-sky-200 hover:bg-sky-400/20 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
                  />
                  Refresh Platform Data
                </button>
              </div>
            </section>

            {error && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-300">
                <span>{error}</span>
                <button
                  onClick={() => loadDashboard(true)}
                  className="font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}

            {loading ? (
              <div className="rounded-2xl border border-sky-400/15 bg-slate-950/75 p-12 text-center text-slate-400">
                <RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin text-sky-300" />
                Loading platform statistics...
              </div>
            ) : (
              <>
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <StatCard
                    title="Total Organisations"
                    value={platformStats?.total ?? 0}
                    subtitle="Registered platform organisations"
                    icon={Database}
                    accent="#38bdf8"
                  />
                  <StatCard
                    title="Pending Applications"
                    value={platformStats?.pending ?? 0}
                    subtitle="Awaiting System Admin review"
                    icon={Clock3}
                    accent="#f59e0b"
                  />
                  <StatCard
                    title="Active Organisations"
                    value={platformStats?.active ?? 0}
                    subtitle="Approved organisations"
                    icon={CheckCircle2}
                    accent="#34d399"
                  />
                  <StatCard
                    title="Rejected Applications"
                    value={platformStats?.rejected ?? 0}
                    subtitle="Rejected organisation applications"
                    icon={CircleAlert}
                    accent="#f87171"
                  />
                  <StatCard
                    title="Suspended Organisations"
                    value={platformStats?.suspended ?? 0}
                    subtitle="Currently suspended organisations"
                    icon={ShieldCheck}
                    accent="#a78bfa"
                  />
                </section>

                <Panel
                  title="Organisation Management"
                  subtitle="Platform-level onboarding and administration"
                  icon={Database}
                >
                  <p className="text-sm leading-6 text-slate-400">
                    Review new aviation organisation applications, approve
                    organisations and manage administrator invitations.
                  </p>

                  <button
                    onClick={() => navigate('/organisations')}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-sky-400"
                  >
                    <Users className="h-4 w-4" />
                    Manage Organisations
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </Panel>
              </>
            )}

            <footer className="border-t border-white/5 py-5 text-xs text-slate-600">
              AeroOpt AI · Platform Administration · System Admin
            </footer>
          </div>
        </div>
      </main>
    );
  }

  // =========================================================
  // ORGANISATION OPERATIONAL DASHBOARD
  // =========================================================

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#030b18] text-slate-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(14,116,144,0.16),transparent_38%),radial-gradient(ellipse_at_bottom_left,rgba(30,64,175,0.12),transparent_35%)]" />

      <div className="relative flex min-h-screen">
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-sky-400/15 bg-[#061326]/95 backdrop-blur-xl transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex min-h-36 items-center justify-center border-b border-white/5 px-3 py-2">
            <img
              src="/aeroopt-logo.webp"
              alt="AeroOpt AI - Intelligent Aviation Governance"
              className="h-[120px] w-[150px] object-contain"
            />
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavigation(item.label)}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
                    item.active
                      ? 'border border-sky-300/20 bg-gradient-to-r from-sky-500/25 to-blue-500/10 text-white shadow-[inset_3px_0_0_#38bdf8]'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      item.active ? 'text-sky-300' : ''
                    }`}
                  />
                  {item.label}

                  {item.label === 'Notifications' &&
                    (overview?.unreadAlerts ?? 0) > 0 && (
                      <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                        {overview?.unreadAlerts}
                      </span>
                    )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-white/5 p-4">
            <div className="mb-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                System {apiStatus === 'Connected' ? 'Online' : apiStatus}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                AeroOpt services status
              </p>
            </div>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? 'Signing out...' : 'Logout'}
            </button>
          </div>
        </aside>

        {mobileMenuOpen && (
          <button
            aria-label="Close navigation"
            className="fixed inset-0 z-30 bg-black/60 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-sky-400/10 bg-[#061326]/85 px-4 backdrop-blur-xl sm:px-7">
            <div className="flex items-center gap-3">
              <button
                className="rounded-lg border border-white/10 p-2 text-slate-300 lg:hidden"
                onClick={() => setMobileMenuOpen((value) => !value)}
                aria-label="Toggle navigation"
              >
                {mobileMenuOpen
                  ? <X className="h-5 w-5" />
                  : <Menu className="h-5 w-5" />}
              </button>

              <div>
                <p className="text-sm font-semibold text-white">
                  Command Center
                </p>
                <p className="hidden text-[11px] text-slate-500 sm:block">
                  Aviation operations overview
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1.5 text-xs text-emerald-300 sm:flex">
                <ShieldCheck className="h-4 w-4" />
                Secure Session
              </div>

              <button
                onClick={() => navigate('/notifications')}
                aria-label="Notifications"
                title="Open Notifications"
                className="relative rounded-xl border border-white/10 p-2 text-slate-300 transition hover:bg-white/5 hover:text-sky-300"
              >
                <Bell className="h-5 w-5" />
                {(overview?.unreadAlerts ?? 0) > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {overview?.unreadAlerts}
                  </span>
                )}
              </button>

              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-white">
                  {user?.name || 'AeroOpt User'}
                </p>
                <p className="text-[10px] capitalize text-sky-300">
                  {user?.role?.replace(/_/g, ' ') || 'User'}
                </p>
              </div>

              <div className="grid h-9 w-9 place-items-center rounded-full border border-sky-300/30 bg-gradient-to-br from-sky-400/30 to-indigo-500/30 text-sm font-bold text-white">
                {(firstName[0] || 'A').toUpperCase()}
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-7">
            <section
              className="relative isolate flex min-h-[220px] items-end overflow-hidden rounded-3xl border border-sky-300/20 bg-[#0a1d35] p-6 shadow-[0_20px_70px_rgba(0,0,0,0.35)] sm:min-h-[260px] sm:p-9"
              style={{
                backgroundImage:
                  "linear-gradient(90deg, rgba(3,11,24,0.96) 0%, rgba(3,11,24,0.72) 42%, rgba(3,11,24,0.12) 100%), linear-gradient(0deg, rgba(3,11,24,0.55), transparent 60%), url('/fighter-jet-bg.jpg')",
                backgroundPosition: 'center',
                backgroundSize: 'cover',
              }}
            >
              <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_75%_20%,rgba(56,189,248,0.2),transparent_30%)]" />

              <div className="max-w-2xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-200">
                  <Activity className="h-3.5 w-3.5" />
                  Operations Overview
                </div>

                <h2 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
                  Hello {firstName} <span aria-hidden="true">👋</span>
                </h2>

                <p className="mt-3 max-w-lg text-sm text-slate-300 sm:text-base">
                  Welcome to your AeroOpt AI command center. Monitor fleet
                  readiness, maintenance, personnel and inventory from one
                  place.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    {apiStatus}
                  </span>
                  <span className="inline-flex items-center gap-2 text-xs text-slate-400">
                    <Clock3 className="h-4 w-4" />
                    Last sync: {formatDate(overview?.lastSyncedAt)}
                  </span>
                </div>
              </div>

              <button
                onClick={() => loadDashboard(true)}
                disabled={loading || refreshing}
                className="absolute right-5 top-5 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/50 px-3 py-2 text-xs font-semibold text-white backdrop-blur hover:border-sky-300/40 disabled:opacity-50 sm:right-7 sm:top-7 sm:px-4 sm:py-2.5 sm:text-sm"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">
                  {refreshing ? 'Refreshing...' : 'Refresh Data'}
                </span>
              </button>
            </section>

            <section
              aria-label="Aviation visuals"
              className="relative overflow-hidden rounded-2xl border border-sky-400/20 bg-[#061326] p-1.5 shadow-[0_16px_50px_rgba(0,0,0,0.30)]"
            >
              <div className="grid grid-cols-2 gap-1.5 md:grid-cols-12">
                {[
                  { title: 'Fighter Aircraft', src: '/aviation-visuals/fighter-aircraft.jpg', span: 'col-span-2 md:col-span-4' },
                  { title: 'Cockpit', src: '/aviation-visuals/cockpit.jpg', span: 'col-span-1 md:col-span-2' },
                  { title: 'Flight Deck', src: '/aviation-visuals/flight-deck.jpg', span: 'col-span-1 md:col-span-2' },
                  { title: 'Aircraft Engine', src: '/aviation-visuals/aircraft-engine.jpg', span: 'col-span-1 md:col-span-2' },
                  { title: 'Runway', src: '/aviation-visuals/runway.jpg', span: 'col-span-1 md:col-span-2' },
                ].map((visual) => (
                  <article
                    key={visual.title}
                    className={`group relative ${visual.span} h-36 overflow-hidden rounded-xl border border-sky-300/15 bg-slate-950 sm:h-44`}
                  >
                    <img
                      src={visual.src}
                      alt={visual.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#020817]/95 via-[#020817]/10 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3">
                      <span className="text-xs font-semibold tracking-wide text-white sm:text-sm">
                        {visual.title}
                      </span>
                      <span className="mb-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Aircraft Fleet"
                value={aircraft?.total ?? 0}
                subtitle={`${aircraft?.available ?? 0} currently available`}
                icon={Plane}
                accent="#38bdf8"
              />
              <StatCard
                title="Crew Personnel"
                value={crew?.total ?? 0}
                subtitle={`${crew?.available ?? 0} currently available`}
                icon={Users}
                accent="#34d399"
              />
              <StatCard
                title="Maintenance Records"
                value={
                  overview?.resources.maintenance.reduce(
                    (sum, item) => sum + item.count,
                    0,
                  ) ?? 0
                }
                subtitle="Records across maintenance statuses"
                icon={Wrench}
                accent="#f59e0b"
              />
              <StatCard
                title="Inventory Items"
                value={inventory?.items ?? 0}
                subtitle={`${inventory?.lowStock ?? 0} low-stock items`}
                icon={Package}
                accent="#a78bfa"
              />
            </section>

            {error && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-200">
                <span>{error}</span>
                <button
                  onClick={() => loadDashboard(true)}
                  className="font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}

            {loading ? (
              <div className="rounded-2xl border border-sky-400/15 bg-slate-950/75 p-12 text-center text-slate-400">
                <RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin text-sky-300" />
                Loading live dashboard data...
              </div>
            ) : (
              <>
                <section className="grid gap-5 xl:grid-cols-3">
                  <Panel
                    title="Fleet Status Overview"
                    subtitle="Aircraft distribution by status"
                    icon={BarChart3}
                  >
                    <div className="h-64">
                      {aircraftChart.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={aircraftChart}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="48%"
                              innerRadius={55}
                              outerRadius={88}
                              paddingAngle={3}
                            >
                              {aircraftChart.map((_, index) => (
                                <Cell
                                  key={index}
                                  fill={COLORS[index % COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                background: '#071629',
                                border: '1px solid #164e63',
                                borderRadius: 10,
                                color: '#fff',
                              }}
                            />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="grid h-full place-items-center text-sm text-slate-500">
                          No aircraft analytics available
                        </div>
                      )}
                    </div>
                  </Panel>

                  <Panel
                    title="Maintenance Trends"
                    subtitle="Maintenance records by status"
                    icon={Wrench}
                  >
                    <div className="h-64">
                      {maintenanceChart.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={maintenanceChart}>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#1e3a5f"
                            />
                            <XAxis
                              dataKey="status"
                              stroke="#94a3b8"
                              fontSize={10}
                            />
                            <YAxis
                              stroke="#94a3b8"
                              fontSize={11}
                              allowDecimals={false}
                            />
                            <Tooltip
                              contentStyle={{
                                background: '#071629',
                                border: '1px solid #164e63',
                                borderRadius: 10,
                                color: '#fff',
                              }}
                            />
                            <Bar
                              dataKey="records"
                              fill="#38bdf8"
                              radius={[7, 7, 0, 0]}
                              maxBarSize={52}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="grid h-full place-items-center text-sm text-slate-500">
                          No maintenance records available
                        </div>
                      )}
                    </div>
                  </Panel>

                  <Panel
                    title="Audit Integrity"
                    subtitle="Hash-chain verification status"
                    icon={ShieldCheck}
                  >
                    {auditVerification ? (
                      <div className="space-y-4">
                        <div
                          className={`flex items-center gap-3 rounded-xl border p-4 ${
                            auditVerification.valid
                              ? 'border-emerald-400/20 bg-emerald-400/10'
                              : 'border-rose-400/20 bg-rose-400/10'
                          }`}
                        >
                          {auditVerification.valid
                            ? <CheckCircle2 className="h-8 w-8 text-emerald-300" />
                            : <CircleAlert className="h-8 w-8 text-rose-300" />}
                          <div>
                            <p
                              className={`font-semibold ${
                                auditVerification.valid
                                  ? 'text-emerald-300'
                                  : 'text-rose-300'
                              }`}
                            >
                              {auditVerification.valid
                                ? 'Hash Chain Valid'
                                : 'Integrity Check Failed'}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {auditVerification.verified} version 2 hashes verified
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-xl bg-white/5 p-3">
                            <p className="text-xs text-slate-500">Total records</p>
                            <p className="mt-1 text-2xl font-bold text-white">
                              {auditVerification.total}
                            </p>
                          </div>
                          <div className="rounded-xl bg-white/5 p-3">
                            <p className="text-xs text-slate-500">Legacy records</p>
                            <p className="mt-1 text-2xl font-bold text-amber-300">
                              {auditVerification.legacyUnverified}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs leading-5 text-slate-500">
                          Legacy records have linked-chain checks only; their
                          original entry hashes are not independently verified.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-700 bg-white/[0.03] p-4 text-sm text-slate-400">
                        Audit verification is unavailable for this account or
                        could not be loaded.
                      </div>
                    )}
                  </Panel>
                </section>

                <section className="grid gap-5 lg:grid-cols-2">
                  <Panel
                    title="Low Stock Inventory"
                    subtitle="Items at or below minimum threshold"
                    icon={AlertTriangle}
                    action={
                      <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-xs text-amber-300">
                        {lowStockItems.length} items
                      </span>
                    }
                  >
                    {lowStockItems.length ? (
                      <div className="space-y-3">
                        {lowStockItems.slice(0, 6).map((item) => (
                          <div
                            key={item.itemCode}
                            className="flex items-center justify-between gap-3 border-b border-white/5 pb-3 last:border-0"
                          >
                            <div>
                              <p className="text-sm font-medium text-white">
                                {item.itemCode}
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                {item.category}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-semibold text-amber-300">
                                {item.availableQuantity} available
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Minimum: {item.minimumThreshold}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="py-8 text-center text-sm text-slate-500">
                        No low-stock inventory items found.
                      </p>
                    )}
                  </Panel>

                  <Panel
                    title="Recent Audit Activity"
                    subtitle="Latest recorded system events"
                    icon={Clock3}
                  >
                    {overview?.recentActivity?.length ? (
                      <div className="space-y-4">
                        {overview.recentActivity.slice(0, 6).map((item, index) => (
                          <div
                            key={`${item.resourceId || 'activity'}-${index}`}
                            className="flex items-start justify-between gap-3 border-b border-white/5 pb-3 last:border-0"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-white">
                                {(item.action || 'System activity').replace(/\./g, ' ')}
                              </p>
                              <p className="mt-1 text-xs capitalize text-slate-500">
                                {item.resourceType || 'System'} ·{' '}
                                {(item.actorRole || 'User').replace(/_/g, ' ')}
                              </p>
                            </div>
                            <p className="shrink-0 text-right text-[11px] text-slate-500">
                              {formatDate(item.occurredAt || item.createdAt)}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="py-8 text-center text-sm text-slate-500">
                        No recent audit activity available.
                      </p>
                    )}
                  </Panel>
                </section>

                <Panel
                  title="Live Aviation Monitoring"
                  subtitle="Latest aircraft records from AeroOpt database · Refreshes every 10 seconds"
                  icon={Activity}
                  action={
                    <span className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                      Monitoring
                    </span>
                  }
                >
                  {aircraftMonitorError ? (
                    <div className="rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-300">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span>{aircraftMonitorError}</span>
                        <button
                          onClick={() => loadDashboard(true)}
                          className="font-semibold underline"
                        >
                          Retry
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="mb-5 grid gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/5 p-4">
                          <p className="text-xs text-slate-400">Available aircraft</p>
                          <p className="mt-2 text-2xl font-bold text-emerald-300">
                            {availableAircraftCount}
                          </p>
                        </div>
                        <div className="rounded-xl border border-rose-400/15 bg-rose-400/5 p-4">
                          <p className="text-xs text-slate-400">Unavailable aircraft</p>
                          <p className="mt-2 text-2xl font-bold text-rose-300">
                            {unavailableAircraftCount}
                          </p>
                        </div>
                        <div className="rounded-xl border border-amber-400/15 bg-amber-400/5 p-4">
                          <p className="text-xs text-slate-400">Maintenance alerts</p>
                          <p className="mt-2 text-2xl font-bold text-amber-300">
                            {maintenanceAlertCount}
                          </p>
                        </div>
                      </div>

                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm text-slate-400">
                          Showing {aircraftRecords.length} of {aircraftTotal} aircraft records
                        </p>
                        <span className="text-xs text-slate-500">
                          MongoDB database monitoring
                        </span>
                      </div>

                      {aircraftRecords.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[700px] text-left text-sm">
                            <thead>
                              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-500">
                                <th className="px-3 py-3">Resource Code</th>
                                <th className="px-3 py-3">Category</th>
                                <th className="px-3 py-3">Availability</th>
                                <th className="px-3 py-3">Maintenance</th>
                                <th className="px-3 py-3">Classification</th>
                                <th className="px-3 py-3">Last Updated</th>
                              </tr>
                            </thead>
                            <tbody>
                              {aircraftRecords.map((item) => (
                                <tr
                                  key={item._id}
                                  className="border-b border-white/5 transition hover:bg-white/[0.03]"
                                >
                                  <td className="px-3 py-4 font-semibold text-white">
                                    {item.resourceCode}
                                  </td>
                                  <td className="px-3 py-4 text-slate-300">
                                    {item.category}
                                  </td>
                                  <td className="px-3 py-4">
                                    <span
                                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                        item.availabilityStatus === 'available'
                                          ? 'bg-emerald-400/10 text-emerald-300'
                                          : item.availabilityStatus === 'unavailable'
                                            ? 'bg-rose-400/10 text-rose-300'
                                            : 'bg-amber-400/10 text-amber-300'
                                      }`}
                                    >
                                      {item.availabilityStatus.replace(/_/g, ' ')}
                                    </span>
                                  </td>
                                  <td className="px-3 py-4">
                                    <span
                                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                        item.maintenanceStatus === 'clear'
                                          ? 'bg-emerald-400/10 text-emerald-300'
                                          : item.maintenanceStatus === 'overdue'
                                            ? 'bg-rose-400/10 text-rose-300'
                                            : 'bg-amber-400/10 text-amber-300'
                                      }`}
                                    >
                                      {item.maintenanceStatus.replace(/_/g, ' ')}
                                    </span>
                                  </td>
                                  <td className="px-3 py-4 text-slate-300 capitalize">
                                    {item.recordClassification}
                                  </td>
                                  <td className="px-3 py-4 text-xs text-slate-400">
                                    {formatDate(item.lastUpdatedAt || item.updatedAt)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="py-8 text-center text-sm text-slate-500">
                          No aircraft records available.
                        </p>
                      )}
                    </>
                  )}
                </Panel>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[
                    { title: 'Fleet Management', description: 'Aircraft records and availability', icon: Plane },
                    { title: 'Crew Management', description: 'Personnel and duty availability', icon: Users },
                    { title: 'Maintenance', description: 'Maintenance records and tracking', icon: Wrench },
                    { title: 'Inventory', description: 'Parts and stock management', icon: Package },
                    { title: 'Governance', description: 'Approvals and audit records', icon: ShieldCheck },
                    { title: 'Data Management', description: 'Sources, imports and data quality', icon: Database },
                  ].map((module) => {
                    const Icon = module.icon;
                    const isClickable = [
                      'Fleet Management',
                      'Crew Management',
                      'Maintenance',
                      'Inventory',
                      'Governance',
                    ].includes(module.title);

                    return (
                      <article
                        key={module.title}
                        role={isClickable ? 'button' : undefined}
                        tabIndex={isClickable ? 0 : undefined}
                        onClick={() => isClickable && handleNavigation(module.title)}
                        onKeyDown={(event) => {
                          if (
                            isClickable &&
                            (event.key === 'Enter' || event.key === ' ')
                          ) {
                            event.preventDefault();
                            handleNavigation(module.title);
                          }
                        }}
                        className={`group rounded-2xl border border-sky-400/10 bg-slate-950/70 p-5 transition hover:border-sky-300/30 hover:bg-slate-900/90 ${
                          isClickable ? 'cursor-pointer' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="rounded-xl bg-sky-400/10 p-3">
                            <Icon className="h-5 w-5 text-sky-300" />
                          </div>
                          <ChevronRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-sky-300" />
                        </div>
                        <h3 className="mt-4 font-semibold text-white">
                          {module.title}
                        </h3>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {module.description}
                        </p>
                      </article>
                    );
                  })}
                </section>

                <footer className="flex flex-col justify-between gap-2 border-t border-white/5 py-4 text-xs text-slate-600 sm:flex-row">
                  <span>AeroOpt AI · Aviation Operations Platform</span>
                  <span>
                    {overview?.classification || 'Administrative data'} ·{' '}
                    {overview?.activeDataSources ?? 0} active data sources
                  </span>
                </footer>
              </>
            )}
          </div>
        </div>
      </div>

      {!isSystemAdmin && criticalPopup && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="critical-alert-title"
          aria-describedby="critical-alert-message"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-rose-400/40 bg-[#071629] shadow-[0_25px_100px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-between border-b border-rose-400/20 bg-rose-500/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-rose-400/30 bg-rose-500/15 p-2">
                  <AlertTriangle className="h-6 w-6 text-rose-300" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-rose-300">
                    Critical System Alert
                  </p>
                  <p className="mt-1 text-[11px] text-rose-200/70">
                    Immediate attention required
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1 text-[10px] font-bold uppercase text-rose-300">
                Critical
              </span>
            </div>

            <div className="p-6">
              <h2 id="critical-alert-title" className="text-xl font-bold text-white">
                {criticalPopup.title}
              </h2>
              <p
                id="critical-alert-message"
                className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300"
              >
                {criticalPopup.message}
              </p>

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={handleDismissCriticalAlert}
                  className="rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/5 hover:text-white"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={handleViewCriticalAlert}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-950/30 transition hover:bg-rose-400"
                >
                  <Bell className="h-4 w-4" />
                  View Alert
                </button>
              </div>

              <p className="mt-4 text-center text-[11px] text-slate-500">
                This alert will remain in your Notifications list.
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
