
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Plane,
  Users,
  Wrench,
  Package,
  Download,
  RefreshCw,
  Search,
  Activity,
  AlertCircle,
  CheckCircle2,
  Printer,
  CalendarDays,
  BarChart3,
} from 'lucide-react';
import api from '../service/api';

type ReportType = 'Aircraft' | 'Crew' | 'Maintenance' | 'Inventory';

interface ReportRow {
  id: string;
  type: ReportType;
  reference: string;
  category: string;
  status: string;
  details: string;
  updatedAt: string;
  classification: string;
}

interface ResourceResponse {
  data?: any[];
  meta?: {
    total?: number;
    pages?: number;
    page?: number;
  };
}

const resourceEndpoints: {
  type: ReportType;
  endpoint: string;
}[] = [
  { type: 'Aircraft', endpoint: '/resources/aircraft' },
  { type: 'Crew', endpoint: '/resources/crew' },
  { type: 'Maintenance', endpoint: '/resources/maintenance' },
  { type: 'Inventory', endpoint: '/resources/inventory' },
];

function getDate(value: unknown): string {
  if (!value) return '';

  const date = new Date(String(value));

  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function mapRecord(type: ReportType, record: any): ReportRow {
  const id = String(record._id || record.id || '');

  if (type === 'Aircraft') {
    return {
      id,
      type,
      reference: record.resourceCode || id,
      category: record.category || 'Aircraft',
      status: record.availabilityStatus || 'Unknown',
      details: `Maintenance: ${record.maintenanceStatus || 'N/A'}`,
      updatedAt: getDate(record.lastUpdatedAt || record.updatedAt),
      classification: record.recordClassification || 'Unknown',
    };
  }

  if (type === 'Crew') {
    return {
      id,
      type,
      reference: record.personnelCode || id,
      category: record.roleCategory || 'Crew',
      status: record.availabilityStatus || 'Unknown',
      details: `Qualification: ${record.qualificationValid ? 'Valid' : 'Not valid'} | Duty: ${record.dutyAvailable ? 'Available' : 'Unavailable'}`,
      updatedAt: getDate(record.lastUpdatedAt || record.updatedAt),
      classification: record.recordClassification || 'Unknown',
    };
  }

  if (type === 'Maintenance') {
    return {
      id,
      type,
      reference: record.recordCode || id,
      category: record.maintenanceCategory || 'Maintenance',
      status: record.status || 'Unknown',
      details: `Resource: ${record.resourceCode || 'N/A'} | Workload: ${record.workloadHours ?? 0} hours`,
      updatedAt: getDate(record.openedAt || record.updatedAt),
      classification: record.recordClassification || 'Unknown',
    };
  }

  return {
    id,
    type,
    reference: record.itemCode || id,
    category: record.category || 'Inventory',
    status:
      Number(record.availableQuantity || 0) <=
      Number(record.minimumThreshold || 0)
        ? 'Low Stock'
        : 'Available',
    details: `Available: ${record.availableQuantity ?? 0} ${record.unit || ''} | Allocated: ${record.allocatedQuantity ?? 0}`,
    updatedAt: getDate(record.lastUpdatedAt || record.updatedAt),
    classification: record.recordClassification || 'Unknown',
  };
}

async function fetchAllRecords(
  endpoint: string,
  type: ReportType
): Promise<ReportRow[]> {
  const limit = 100;

  const firstResponse = await api.get(endpoint, {
    params: { page: 1, limit },
  });

  const firstData = firstResponse.data as ResourceResponse;

  const firstRecords = Array.isArray(firstData.data)
    ? firstData.data
    : [];

  const totalPages = Math.max(
    1,
    Math.min(Number(firstData.meta?.pages || 1), 100)
  );

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      api.get(endpoint, {
        params: { page: index + 2, limit },
      })
    )
  );

  const allRecords = [
    ...firstRecords,
    ...remainingPages.flatMap(response => {
      const records = response.data?.data;
      return Array.isArray(records) ? records : [];
    }),
  ];

  return allRecords.map(record => mapRecord(type, record));
}

function escapeCsv(value: unknown): string {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function formatDate(value: string): string {
  if (!value) return 'N/A';

  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function statusColor(status: string): string {
  const value = status.toLowerCase();

  if (
    value.includes('available') ||
    value.includes('completed') ||
    value.includes('valid')
  ) {
    return 'text-emerald-300 bg-emerald-400/10';
  }

  if (
    value.includes('delayed') ||
    value.includes('overdue') ||
    value.includes('low stock') ||
    value.includes('unavailable')
  ) {
    return 'text-rose-300 bg-rose-400/10';
  }

  return 'text-amber-300 bg-amber-400/10';
}

export default function Reports() {
  const navigate = useNavigate();

  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  async function loadReports() {
    setLoading(true);
    setError('');

    try {
      const results = await Promise.allSettled(
        resourceEndpoints.map(item =>
          fetchAllRecords(item.endpoint, item.type)
        )
      );

      const successfulRows = results.flatMap(result =>
        result.status === 'fulfilled' ? result.value : []
      );

      setRows(successfulRows);

      const failedCount = results.filter(
        result => result.status === 'rejected'
      ).length;

      if (failedCount > 0) {
        setError(
          `${failedCount} resource report(s) could not be loaded. Displayed data may be incomplete.`
        );
      }
    } catch {
      setError('Unable to load operational reports. Please try again.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReports();
  }, []);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rows.filter(row => {
      const matchesType =
        selectedType === 'All' || row.type === selectedType;

      const matchesSearch =
        !query ||
        [
          row.reference,
          row.category,
          row.status,
          row.details,
          row.classification,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);

      const recordDate = row.updatedAt
        ? row.updatedAt.slice(0, 10)
        : '';

      const matchesFromDate =
        !fromDate || (recordDate !== '' && recordDate >= fromDate);

      const matchesToDate =
        !toDate || (recordDate !== '' && recordDate <= toDate);

      return (
        matchesType &&
        matchesSearch &&
        matchesFromDate &&
        matchesToDate
      );
    });
  }, [rows, search, selectedType, fromDate, toDate]);

  const stats = useMemo(
    () => [
      {
        title: 'Aircraft Records',
        value: filteredRows.filter(row => row.type === 'Aircraft').length,
        icon: Plane,
        color: 'text-sky-300',
      },
      {
        title: 'Crew Records',
        value: filteredRows.filter(row => row.type === 'Crew').length,
        icon: Users,
        color: 'text-emerald-300',
      },
      {
        title: 'Maintenance Records',
        value: filteredRows.filter(row => row.type === 'Maintenance').length,
        icon: Wrench,
        color: 'text-amber-300',
      },
      {
        title: 'Inventory Records',
        value: filteredRows.filter(row => row.type === 'Inventory').length,
        icon: Package,
        color: 'text-rose-300',
      },
    ],
    [filteredRows]
  );

  const statusSummary = useMemo(() => {
    const summary: Record<string, number> = {};

    filteredRows.forEach(row => {
      const status = row.status || 'Unknown';
      summary[status] = (summary[status] || 0) + 1;
    });

    return Object.entries(summary).sort((a, b) => b[1] - a[1]);
  }, [filteredRows]);

  function exportCsv() {
    if (filteredRows.length === 0) return;

    const headers = [
      'Resource Type',
      'Reference',
      'Category',
      'Status',
      'Details',
      'Last Updated',
      'Classification',
    ];

    const csvRows = filteredRows.map(row => [
      row.type,
      row.reference,
      row.category,
      row.status,
      row.details,
      row.updatedAt,
      row.classification,
    ]);

    const csv = [
      headers.map(escapeCsv).join(','),
      ...csvRows.map(row => row.map(escapeCsv).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `aeroopt-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    window.print();
  }

  function clearFilters() {
    setSearch('');
    setSelectedType('All');
    setFromDate('');
    setToDate('');
  }

  return (
    <main className="min-h-screen bg-[#030b18] p-4 text-slate-100 sm:p-7">
      <style>{`
        @media print {
          @page {
            size: landscape;
            margin: 12mm;
          }

          body {
            background: white !important;
            color: black !important;
          }

          .report-no-print {
            display: none !important;
          }

          .report-print-area {
            background: white !important;
            color: black !important;
            border: 1px solid #ddd !important;
            break-inside: avoid;
          }

          .report-print-area * {
            color: black !important;
            border-color: #ddd !important;
          }

          .report-table {
            min-width: 100% !important;
            font-size: 9px !important;
          }

          main {
            background: white !important;
            padding: 0 !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[1600px] space-y-7">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              onClick={() => navigate('/dashboard')}
              className="report-no-print mb-4 flex items-center gap-2 text-sm text-slate-400 hover:text-white"
            >
              <ArrowLeft size={16} />
              Back to Dashboard
            </button>

            <h1 className="text-3xl font-bold text-white">
              Operational Reports
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Database-backed operational reports for AeroOpt AI
            </p>
          </div>

          <div className="report-no-print flex flex-wrap gap-3">
            <button
              onClick={() => void loadReports()}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0a1d35] px-4 py-3 text-sm text-slate-200 hover:bg-[#122b49] disabled:opacity-50"
            >
              <RefreshCw size={17} />
              Refresh
            </button>

            <button
              onClick={exportCsv}
              disabled={loading || filteredRows.length === 0}
              className="flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={17} />
              Export CSV
            </button>

            <button
              onClick={exportPdf}
              disabled={loading || filteredRows.length === 0}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer size={17} />
              Export PDF
            </button>
          </div>
        </header>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-300">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(stat => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="report-print-area rounded-2xl border border-white/10 bg-[#0a1d35] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">{stat.title}</p>
                  <Icon className={`h-6 w-6 ${stat.color}`} />
                </div>

                <p className="mt-4 text-3xl font-bold text-white">
                  {loading ? '...' : stat.value}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  Filtered database records
                </p>
              </div>
            );
          })}
        </section>

        <section className="report-print-area rounded-2xl border border-white/10 bg-[#0a1d35] p-5">
          <div className="mb-5 flex items-center gap-3">
            <BarChart3 className="text-sky-300" />
            <div>
              <h2 className="text-lg font-semibold text-white">
                Operational Summary
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Status breakdown for the currently filtered records
              </p>
            </div>
          </div>

          <div className="mb-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#061326] p-4">
              <p className="text-sm text-slate-400">Total Filtered Records</p>
              <p className="mt-2 text-3xl font-bold text-white">
                {loading ? '...' : filteredRows.length}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#061326] p-4">
              <p className="text-sm text-slate-400">Unique Status Types</p>
              <p className="mt-2 text-3xl font-bold text-white">
                {loading ? '...' : statusSummary.length}
              </p>
            </div>
          </div>

          {statusSummary.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {statusSummary.map(([status, count]) => (
                <div
                  key={status}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#061326] p-4"
                >
                  <span className={`rounded-full px-3 py-1 text-xs ${statusColor(status)}`}>
                    {status}
                  </span>
                  <span className="font-semibold text-white">{count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              No status summary available.
            </p>
          )}
        </section>

        <section className="report-print-area rounded-2xl border border-white/10 bg-[#0a1d35] p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Resource Report Registry
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Search, filter and export operational records
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-emerald-300">
              <Activity size={15} />
              Database Report
            </div>
          </div>

          <div className="report-no-print mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search records..."
                className="w-full rounded-xl border border-white/10 bg-[#061326] py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400/50"
              />
            </div>

            <select
              value={selectedType}
              onChange={event => setSelectedType(event.target.value)}
              className="rounded-xl border border-white/10 bg-[#061326] px-4 py-3 text-sm text-white outline-none focus:border-sky-400/50"
            >
              <option value="All">All Resources</option>
              <option value="Aircraft">Aircraft</option>
              <option value="Crew">Crew</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Inventory">Inventory</option>
            </select>

            <div className="relative">
              <CalendarDays
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={event => setFromDate(event.target.value)}
                aria-label="From date"
                className="w-full rounded-xl border border-white/10 bg-[#061326] py-3 pl-10 pr-3 text-sm text-white outline-none focus:border-sky-400/50"
              />
            </div>

            <div className="relative">
              <CalendarDays
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={event => setToDate(event.target.value)}
                aria-label="To date"
                className="w-full rounded-xl border border-white/10 bg-[#061326] py-3 pl-10 pr-3 text-sm text-white outline-none focus:border-sky-400/50"
              />
            </div>
          </div>

          <div className="report-no-print mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {loading
                ? 'Loading records...'
                : `${filteredRows.length} records found`}
            </p>

            <button
              onClick={clearFilters}
              className="text-xs text-sky-300 hover:text-sky-200"
            >
              Clear all filters
            </button>
          </div>

          <div className="mb-4 hidden text-xs text-slate-500 print:block">
            Report generated: {new Date().toLocaleString('en-IN')}
            {' | '}
            Date range: {fromDate || 'Any'} to {toDate || 'Any'}
          </div>

          <div className="overflow-x-auto">
            <table className="report-table w-full min-w-[950px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-4">Resource</th>
                  <th className="px-4 py-4">Reference</th>
                  <th className="px-4 py-4">Category</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4">Details</th>
                  <th className="px-4 py-4">Last Updated</th>
                  <th className="px-4 py-4">Classification</th>
                </tr>
              </thead>

              <tbody>
                {!loading && filteredRows.map((row, index) => (
                  <tr
                    key={`${row.type}-${row.id || index}`}
                    className="border-b border-white/5 hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-4 font-medium text-slate-200">
                      {row.type}
                    </td>
                    <td className="px-4 py-4 font-mono text-sky-300">
                      {row.reference}
                    </td>
                    <td className="px-4 py-4 text-slate-300">
                      {row.category}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`rounded-full px-3 py-1 text-xs ${statusColor(row.status)}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="max-w-[260px] px-4 py-4 text-xs text-slate-400">
                      {row.details}
                    </td>
                    <td className="px-4 py-4 text-slate-400">
                      {formatDate(row.updatedAt)}
                    </td>
                    <td className="px-4 py-4 text-slate-400">
                      {row.classification}
                    </td>
                  </tr>
                ))}

                {!loading && filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <FileText
                        className="mx-auto mb-3 text-slate-500"
                        size={30}
                      />
                      <p className="text-slate-300">
                        No report records found
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try changing your search or filters.
                      </p>
                    </td>
                  </tr>
                )}

                {loading && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-slate-400"
                    >
                      Loading operational reports...
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="report-no-print flex items-center gap-2 text-xs text-slate-500">
          <CheckCircle2 size={15} className="text-emerald-400" />
          Reports use AeroOpt AI resource APIs. Exports include currently
          filtered records.
        </div>
      </div>
    </main>
  );
}
