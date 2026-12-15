
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plane,
  Users,
  Wrench,
  Package,
  TrendingUp,
  Activity,
  BarChart3,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import api from '../service/api';

interface AnalyticsData {
  fleet: number;
  crew: number;
  maintenance: number;
  inventory: number;
}

const monthlyData = [
  { month: 'Jan', flights: 120, maintenance: 18 },
  { month: 'Feb', flights: 145, maintenance: 14 },
  { month: 'Mar', flights: 135, maintenance: 20 },
  { month: 'Apr', flights: 165, maintenance: 12 },
  { month: 'May', flights: 180, maintenance: 16 },
  { month: 'Jun', flights: 195, maintenance: 11 },
];

const COLORS = ['#38bdf8', '#34d399', '#fbbf24', '#fb7185'];

export default function Analytics() {
  const navigate = useNavigate();

  const [data, setData] = useState<AnalyticsData>({
    fleet: 0,
    crew: 0,
    maintenance: 0,
    inventory: 0,
  });

  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadAnalytics() {
      setLoading(true);
      setApiError('');

      try {
        const endpoints = [
          '/resources/aircraft',
          '/resources/crew',
          '/resources/maintenance',
          '/resources/inventory',
        ];

        const results = await Promise.allSettled(
          endpoints.map(endpoint =>
            api.get(endpoint, {
              params: { page: 1, limit: 1 },
            })
          )
        );

        if (!active) return;

        const getCount = (
          result: PromiseSettledResult<any>
        ): number => {
          if (result.status !== 'fulfilled') {
            return 0;
          }

          const response = result.value.data;

          // Backend returns total records in meta.total
          if (typeof response?.meta?.total === 'number') {
            return response.meta.total;
          }

          const records = response?.data;

          if (Array.isArray(records)) {
            return records.length;
          }

          if (Array.isArray(records?.records)) {
            return records.records.length;
          }

          if (Array.isArray(records?.items)) {
            return records.items.length;
          }

          return 0;
        };

        const failedRequests = results.filter(
          result => result.status === 'rejected'
        ).length;

        setData({
          fleet: getCount(results[0]),
          crew: getCount(results[1]),
          maintenance: getCount(results[2]),
          inventory: getCount(results[3]),
        });

        if (failedRequests > 0) {
          setApiError(
            `${failedRequests} resource API request(s) failed. Some counts may be incomplete.`
          );
        }
      } catch (error) {
        console.error('ANALYTICS ERROR:', error);

        if (active) {
          setApiError('Unable to load analytics data.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadAnalytics();

    return () => {
      active = false;
    };
  }, []);

  const stats = [
    {
      title: 'Total Aircraft',
      value: data.fleet,
      icon: Plane,
      color: 'text-sky-300',
    },
    {
      title: 'Total Crew',
      value: data.crew,
      icon: Users,
      color: 'text-emerald-300',
    },
    {
      title: 'Maintenance Records',
      value: data.maintenance,
      icon: Wrench,
      color: 'text-amber-300',
    },
    {
      title: 'Inventory Items',
      value: data.inventory,
      icon: Package,
      color: 'text-rose-300',
    },
  ];

  const resourceData = [
    { name: 'Aircraft', value: data.fleet },
    { name: 'Crew', value: data.crew },
    { name: 'Maintenance', value: data.maintenance },
    { name: 'Inventory', value: data.inventory },
  ];

  return (
    <main className="min-h-screen bg-[#030b18] p-4 text-slate-100 sm:p-7">
      <div className="mx-auto max-w-[1600px] space-y-7">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              onClick={() => navigate('/dashboard')}
              className="mb-4 flex items-center gap-2 text-sm text-slate-400 hover:text-white"
            >
              <ArrowLeft size={16} />
              Back to Dashboard
            </button>

            <h1 className="text-3xl font-bold text-white">
              Analytics & Performance
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Monitor operational performance and resource utilization
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-300">
            <Activity size={18} />
            Operational Overview
          </div>
        </header>

        {apiError && (
          <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-300">
            {apiError}
          </div>
        )}

        {/* STAT CARDS */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(stat => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="rounded-2xl border border-white/10 bg-[#0a1d35] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">
                    {stat.title}
                  </p>

                  <Icon className={`h-6 w-6 ${stat.color}`} />
                </div>

                <p className="mt-4 text-3xl font-bold text-white">
                  {loading ? '...' : stat.value}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  Total database records
                </p>
              </div>
            );
          })}
        </section>

        {/* CHARTS */}
        <section className="grid gap-6 xl:grid-cols-2">

          <div className="rounded-2xl border border-white/10 bg-[#0a1d35] p-5">
            <div className="mb-6 flex items-center gap-3">
              <BarChart3 className="text-sky-300" />

              <h2 className="font-semibold text-white">
                Monthly Flight Performance
              </h2>
            </div>

            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#26384d"
                  />

                  <XAxis dataKey="month" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />

                  <Tooltip
                    contentStyle={{
                      background: '#0a1d35',
                      border: '1px solid #334155',
                      color: '#fff',
                    }}
                  />

                  <Bar
                    dataKey="flights"
                    fill="#38bdf8"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Illustrative sample data, not live flight records.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0a1d35] p-5">
            <div className="mb-6 flex items-center gap-3">
              <Activity className="text-emerald-300" />

              <h2 className="font-semibold text-white">
                Resource Distribution
              </h2>
            </div>

            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={resourceData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label
                  >
                    {resourceData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>

                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0a1d35] p-5 xl:col-span-2">
            <div className="mb-6 flex items-center gap-3">
              <TrendingUp className="text-sky-300" />

              <h2 className="font-semibold text-white">
                Flight & Maintenance Trends
              </h2>
            </div>

            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#26384d"
                  />

                  <XAxis dataKey="month" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />

                  <Tooltip />
                  <Legend />

                  <Line
                    type="monotone"
                    dataKey="flights"
                    stroke="#38bdf8"
                    strokeWidth={3}
                  />

                  <Line
                    type="monotone"
                    dataKey="maintenance"
                    stroke="#fbbf24"
                    strokeWidth={3}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Illustrative sample trends, not live operational records.
            </p>
          </div>

        </section>
      </div>
    </main>
  );
}
