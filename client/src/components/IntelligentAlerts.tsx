
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Bell,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Clock3,
  RefreshCw,
  CheckCheck,
  Package,
  Plane,
  Wrench,
  Activity
} from 'lucide-react';

import api from '../service/api';

interface NotificationItem {
  _id: string;
  category: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  isRead: boolean;
  isActive: boolean;
  relatedRecordId?: string;
  acknowledgedAt?: string;
  createdAt?: string;
  resolvedAt?: string;
}

interface NotificationSummary {
  unread: number;
  active: number;
  resolved: number;
  critical: number;
}

type AlertTab = 'active' | 'resolved';

function formatAlertDate(value?: string) {
  if (!value) return 'Date unavailable';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return date.toLocaleString();
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'availability':
      return Plane;
    case 'maintenance':
      return Wrench;
    case 'inventory':
      return Package;
    default:
      return Activity;
  }
}

function getSeverityStyle(severity: string) {
  switch (severity) {
    case 'critical':
      return {
        text: 'text-rose-300',
        background: 'bg-rose-400/10',
        border: 'border-rose-400/20',
        label: 'CRITICAL'
      };

    case 'warning':
      return {
        text: 'text-amber-300',
        background: 'bg-amber-400/10',
        border: 'border-amber-400/20',
        label: 'WARNING'
      };

    default:
      return {
        text: 'text-sky-300',
        background: 'bg-sky-400/10',
        border: 'border-sky-400/20',
        label: 'INFO'
      };
  }
}

export default function IntelligentAlerts() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<
    NotificationItem[]
  >([]);

  const [summary, setSummary] = useState<NotificationSummary>({
    unread: 0,
    active: 0,
    resolved: 0,
    critical: 0
  });

  const [activeTab, setActiveTab] = useState<AlertTab>('active');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState('');
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    }

    setError('');

    try {
      const [notificationResponse, summaryResponse] = await Promise.all([
        api.get('/notifications'),
        api.get('/notifications/summary')
      ]);

      setNotifications(notificationResponse.data.data ?? []);

      setSummary(
        summaryResponse.data.data ?? {
          unread: 0,
          active: 0,
          resolved: 0,
          critical: 0
        }
      );
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          'Unable to load notifications. Please retry.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();

    const interval = window.setInterval(() => {
      loadNotifications();
    }, 10000);

    return () => window.clearInterval(interval);
  }, [loadNotifications]);

  async function acknowledgeNotification(id: string) {
    setProcessingId(id);

    try {
      await api.patch(`/notifications/${id}/read`);
      await loadNotifications();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          'Unable to acknowledge notification.'
      );
    } finally {
      setProcessingId('');
    }
  }

  async function acknowledgeAll() {
    setProcessingId('all');

    try {
      await api.patch('/notifications/read-all');
      await loadNotifications();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          'Unable to acknowledge notifications.'
      );
    } finally {
      setProcessingId('');
    }
  }

  const visibleNotifications = notifications.filter((item) =>
    activeTab === 'active' ? item.isActive : !item.isActive
  );

  return (
    <section
      id="intelligent-alerts"
      className="rounded-2xl border border-sky-400/15 bg-slate-950/75 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.2)] backdrop-blur-xl"
    >
      {/* HEADER */}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-sky-400/15 bg-sky-400/10 p-3">
            <Bell className="h-5 w-5 text-sky-300" />
          </div>

          <div>
            <h3 className="font-semibold text-white">
              Intelligent Alerts Center
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Automated aviation operational alerts
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => loadNotifications(true)}
            disabled={refreshing}
            className="rounded-lg border border-white/10 p-2 text-slate-300 transition hover:border-sky-300/30 hover:text-sky-300 disabled:opacity-50"
            aria-label="Refresh alerts"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                refreshing ? 'animate-spin' : ''
              }`}
            />
          </button>

          <button
            onClick={acknowledgeAll}
            disabled={summary.unread === 0 || processingId === 'all'}
            className="inline-flex items-center gap-2 rounded-lg border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCheck className="h-4 w-4" />
            Acknowledge All
          </button>

          <button
            onClick={() => navigate('/notifications')}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-400/20"
          >
            View All
          </button>
        </div>
      </div>

      {/* SUMMARY */}

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-sky-400/15 bg-sky-400/5 p-3">
          <p className="text-xs text-slate-400">Unread</p>
          <p className="mt-2 text-2xl font-bold text-sky-300">
            {summary.unread}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/5 p-3">
          <p className="text-xs text-slate-400">Active</p>
          <p className="mt-2 text-2xl font-bold text-emerald-300">
            {summary.active}
          </p>
        </div>

        <div className="rounded-xl border border-rose-400/15 bg-rose-400/5 p-3">
          <p className="text-xs text-slate-400">Critical</p>
          <p className="mt-2 text-2xl font-bold text-rose-300">
            {summary.critical}
          </p>
        </div>

        <div className="rounded-xl border border-slate-400/15 bg-white/[0.03] p-3">
          <p className="text-xs text-slate-400">Resolved</p>
          <p className="mt-2 text-2xl font-bold text-slate-300">
            {summary.resolved}
          </p>
        </div>
      </div>

      {/* TABS */}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
        <div className="flex gap-5">
          <button
            onClick={() => setActiveTab('active')}
            className={`border-b-2 pb-3 text-sm font-semibold transition ${
              activeTab === 'active'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-500 hover:text-white'
            }`}
          >
            Active Alerts ({summary.active})
          </button>

          <button
            onClick={() => setActiveTab('resolved')}
            className={`border-b-2 pb-3 text-sm font-semibold transition ${
              activeTab === 'resolved'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-slate-500 hover:text-white'
            }`}
          >
            Resolved History ({summary.resolved})
          </button>
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-300">
          <span>{error}</span>

          <button
            onClick={() => loadNotifications(true)}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* LOADING AND ALERT LIST */}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          <RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin text-sky-300" />
          Loading intelligent alerts...
        </div>
      ) : visibleNotifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-white/[0.02] py-12 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-emerald-400" />

          <p className="font-semibold text-white">
            {activeTab === 'active'
              ? 'No active alerts'
              : 'No resolved alerts'}
          </p>

          <p className="mt-2 text-xs text-slate-500">
            {activeTab === 'active'
              ? 'All monitored operational conditions are currently clear.'
              : 'Resolved notifications will appear here.'}
          </p>
        </div>
      ) : (
        <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
          {visibleNotifications.map((item) => {
            const Icon = getCategoryIcon(item.category);
            const style = getSeverityStyle(item.severity);

            return (
              <article
                key={item._id}
                className={`rounded-xl border p-4 transition hover:bg-white/[0.03] ${
                  item.isRead
                    ? 'border-white/5 bg-white/[0.02]'
                    : `${style.border} bg-white/[0.035]`
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <div className={`h-fit rounded-xl p-3 ${style.background}`}>
                      {item.severity === 'critical' ? (
                        <ShieldAlert className={`h-5 w-5 ${style.text}`} />
                      ) : item.severity === 'warning' ? (
                        <AlertTriangle className={`h-5 w-5 ${style.text}`} />
                      ) : (
                        <Icon className={`h-5 w-5 ${style.text}`} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-semibold text-white">
                          {item.title}
                        </h4>

                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wider ${style.background} ${style.border} ${style.text}`}
                        >
                          {style.label}
                        </span>

                        {!item.isRead && (
                          <span className="h-2 w-2 rounded-full bg-sky-400" />
                        )}
                      </div>

                      <p className="mt-2 text-sm leading-6 text-slate-400">
                        {item.message}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock3 className="h-3 w-3" />
                          {formatAlertDate(
                            item.createdAt || item.acknowledgedAt
                          )}
                        </span>

                        <span className="capitalize">
                          {item.category.replace(/_/g, ' ')}
                        </span>

                        {item.relatedRecordId && (
                          <span>
                            Record: {item.relatedRecordId.slice(-8)}
                          </span>
                        )}
                      </div>

                      {!item.isActive && item.resolvedAt && (
                        <p className="mt-2 text-xs text-emerald-300">
                          Resolved: {formatAlertDate(item.resolvedAt)}
                        </p>
                      )}
                    </div>
                  </div>

                  {item.isActive && !item.isRead && (
                    <button
                      onClick={() => acknowledgeNotification(item._id)}
                      disabled={processingId === item._id}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-400/20 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />

                      {processingId === item._id
                        ? 'Processing...'
                        : 'Acknowledge'}
                    </button>
                  )}

                  {item.isRead && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      Acknowledged
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* FOOTER */}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-4 text-[11px] text-slate-500">
        <span>Automatic refresh every 10 seconds</span>
        <span>Powered by AeroOpt AI Alert Engine</span>
      </div>
    </section>
  );
}
