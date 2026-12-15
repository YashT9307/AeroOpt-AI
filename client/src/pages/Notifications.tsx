
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  ArrowLeft,
  Bell,
  CheckCheck,
  RefreshCw,
  AlertTriangle,
  Info,
  ShieldAlert,
  Wrench,
  Package,
  Database,
  Clock,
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
  createdAt?: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
}

interface Summary {
  unread: number;
  active: number;
  resolved: number;
  critical: number;
}

interface ApiResponse<T> {
  data?: T;
}

type FilterType = 'all' | 'unread' | 'active' | 'resolved';

const emptySummary: Summary = {
  unread: 0,
  active: 0,
  resolved: 0,
  critical: 0,
};

const filters: { value: FilterType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'active', label: 'Active' },
  { value: 'resolved', label: 'Resolved' },
];

export default function Notifications() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [filter, setFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  const fetchNotifications = useCallback(async () => {
    try {
      setError('');

      const [listResponse, summaryResponse] = await Promise.all([
        api.get<ApiResponse<NotificationItem[]>>('/notifications'),
        api.get<ApiResponse<Summary>>('/notifications/summary'),
      ]);

      setNotifications(listResponse.data.data ?? []);
      setSummary(summaryResponse.data.data ?? emptySummary);
    } catch (err: unknown) {
      const errorMessage =
        typeof err === 'object' && err !== null && 'response' in err
          ? (
              err as {
                response?: {
                  data?: {
                    message?: string;
                    error?: string;
                  };
                };
              }
            ).response?.data?.message ||
            (
              err as {
                response?: {
                  data?: {
                    error?: string;
                  };
                };
              }
            ).response?.data?.error
          : undefined;

      setError(
        errorMessage ||
          'Unable to load notifications. Please check the server.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  const markAsRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      await fetchNotifications();
    } catch {
      setError('Could not mark notification as read.');
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      await fetchNotifications();
    } catch {
      setError('Could not mark all notifications as read.');
    }
  };

  const filteredNotifications = notifications
    .filter((item) => {
      switch (filter) {
        case 'unread':
          return !item.isRead;

        case 'active':
          return item.isActive;

        case 'resolved':
          return !item.isActive;

        default:
          return true;
      }
    })
    .sort((a, b) => {
      const dateA = a.createdAt
        ? new Date(a.createdAt).getTime()
        : 0;

      const dateB = b.createdAt
        ? new Date(b.createdAt).getTime()
        : 0;

      return dateB - dateA;
    });

  const getIcon = (category: string) => {
    switch (category) {
      case 'maintenance':
        return Wrench;

      case 'inventory':
        return Package;

      case 'data_quality':
      case 'stale_data':
        return Database;

      case 'security':
        return ShieldAlert;

      default:
        return AlertTriangle;
    }
  };

  const getSeverityStyle = (severity: string): string => {
    if (severity === 'critical') {
      return 'border-red-400/20 bg-red-500/10 text-red-300';
    }

    if (severity === 'warning') {
      return 'border-amber-400/20 bg-amber-500/10 text-amber-300';
    }

    return 'border-sky-400/20 bg-sky-500/10 text-sky-300';
  };

  const formatDate = (date?: string): string => {
    if (!date) return 'Date unavailable';

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return 'Date unavailable';
    }

    return parsed.toLocaleString();
  };

  const stats = [
    { label: 'Total Alerts', value: notifications.length, icon: Bell },
    { label: 'Unread', value: summary.unread, icon: Info },
    { label: 'Active', value: summary.active, icon: AlertTriangle },
    { label: 'Critical', value: summary.critical, icon: ShieldAlert },
  ];

  return (
    <div className="min-h-screen bg-[#06111f] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#081727]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-xl border border-white/10 bg-white/5 p-2.5 hover:bg-white/10"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={19} />
            </button>

            <div>
              <h1 className="text-xl font-bold sm:text-2xl">
                Notifications & Alerts
              </h1>
              <p className="text-xs text-slate-400">
                AeroOpt AI · System alert center
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => void fetchNotifications()}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
            >
              <RefreshCw size={16} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              onClick={() => void markAllAsRead()}
              disabled={summary.unread === 0}
              className="flex items-center gap-2 rounded-xl bg-sky-500 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCheck size={16} />
              <span className="hidden sm:inline">Read all</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-7">
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/10 bg-[#0c2035] p-5 shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">{stat.label}</p>
                  <Icon className="text-sky-400" size={20} />
                </div>

                <p className="mt-3 text-3xl font-bold">{stat.value}</p>
              </div>
            );
          })}
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#0c2035] p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">All Notifications</h2>
              <p className="text-sm text-slate-400">
                Monitor and acknowledge system alerts
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {filters.map((item) => (
                <button
                  key={item.value}
                  onClick={() => setFilter(item.value)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    filter === item.value
                      ? 'bg-sky-500 text-white'
                      : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-slate-400">
              Loading notifications...
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="py-16 text-center">
              <Bell className="mx-auto mb-3 text-slate-500" size={38} />

              <p className="font-medium text-slate-300">
                No notifications found
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Notifications will appear here when the system generates alerts.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotifications.map((item) => {
                const Icon = getIcon(item.category);

                return (
                  <article
                    key={item._id}
                    className={`rounded-xl border p-4 transition ${
                      item.isRead
                        ? 'border-white/10 bg-[#091a2b]'
                        : 'border-sky-400/30 bg-sky-500/[0.06]'
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5">
                        <Icon size={21} className="text-sky-400" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-slate-100">
                            {item.title}
                          </h3>

                          <span
                            className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${getSeverityStyle(item.severity)}`}
                          >
                            {item.severity}
                          </span>

                          {!item.isRead && (
                            <span className="rounded-full bg-sky-500/15 px-2.5 py-1 text-[10px] font-bold text-sky-300">
                              UNREAD
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-sm leading-6 text-slate-300">
                          {item.message}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <Clock size={13} />
                            {formatDate(item.createdAt)}
                          </span>

                          <span className="capitalize">
                            {item.category.replace(/_/g, ' ')}
                          </span>

                          <span>
                            {item.isActive ? 'Active' : 'Resolved'}
                          </span>
                        </div>
                      </div>

                      {!item.isRead && (
                        <button
                          onClick={() => void markAsRead(item._id)}
                          className="shrink-0 rounded-lg border border-sky-400/20 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
