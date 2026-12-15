
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../service/api';

import {
  ArrowLeft,
  Wrench,
  Plus,
  Search,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plane,
  X,
  Pencil,
  Trash2,
  RefreshCw,
} from 'lucide-react';

type MaintenanceStatus =
  | 'planned'
  | 'in_progress'
  | 'completed'
  | 'delayed';

interface MaintenanceRecord {
  _id?: string;
  id?: string;
  recordCode: string;
  resourceCode: string;
  maintenanceCategory: string;
  status: MaintenanceStatus;
  openedAt: string;
  estimatedCompletionAt?: string;
  completedAt?: string;
  workloadHours: number;
  notes?: string;
}

interface MaintenanceForm {
  resourceCode: string;
  maintenanceCategory: string;
  status: MaintenanceStatus;
  openedAt: string;
  estimatedCompletionAt: string;
  workloadHours: string;
  notes: string;
  justification: string;
}

const initialForm: MaintenanceForm = {
  resourceCode: '',
  maintenanceCategory: '',
  status: 'planned',
  openedAt: new Date().toISOString().slice(0, 10),
  estimatedCompletionAt: '',
  workloadHours: '',
  notes: '',
  justification: '',
};

const statusLabels: Record<MaintenanceStatus, string> = {
  planned: 'Planned',
  in_progress: 'In Progress',
  completed: 'Completed',
  delayed: 'Delayed',
};

function getRecords(responseData: any): MaintenanceRecord[] {
  const data = responseData?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.records)) return data.records;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(responseData?.records)) return responseData.records;
  if (Array.isArray(responseData?.items)) return responseData.items;

  return [];
}

function formatDate(value?: string) {
  if (!value) return 'Not specified';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Not specified';

  return date.toLocaleDateString();
}

function getStatusStyle(status: MaintenanceStatus) {
  switch (status) {
    case 'completed':
      return 'bg-emerald-400/10 text-emerald-300';
    case 'in_progress':
      return 'bg-sky-400/10 text-sky-300';
    case 'delayed':
      return 'bg-rose-400/10 text-rose-300';
    default:
      return 'bg-amber-400/10 text-amber-300';
  }
}

export default function Maintenance() {
  const navigate = useNavigate();

  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] =
    useState<MaintenanceRecord | null>(null);

  const [form, setForm] = useState<MaintenanceForm>(initialForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // LOAD MAINTENANCE RECORDS
  const loadMaintenance = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get('/resources/maintenance');

      setRecords(getRecords(response.data));
    } catch (err: any) {
      console.error('MAINTENANCE LOAD ERROR:', err);
      console.error('SERVER RESPONSE:', err.response?.data);

      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to load maintenance records.'
      );

      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMaintenance();
  }, []);

  // SUMMARY CARDS
  const totalRecords = records.length;

  const inProgress = records.filter(
    record => record.status === 'in_progress'
  ).length;

  const completed = records.filter(
    record => record.status === 'completed'
  ).length;

  const delayed = records.filter(
    record => record.status === 'delayed'
  ).length;

  // SEARCH AND FILTER
  const filteredRecords = useMemo(() => {
    const searchText = search.toLowerCase().trim();

    return records.filter(record => {
      const matchesSearch =
        (record.recordCode || '').toLowerCase().includes(searchText) ||
        (record.resourceCode || '').toLowerCase().includes(searchText) ||
        (record.maintenanceCategory || '').toLowerCase().includes(searchText);

      const matchesFilter =
        filter === 'All' || record.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [records, search, filter]);

  // OPEN ADD FORM
  const openAddForm = () => {
    setEditingRecord(null);
    setForm(initialForm);
    setError('');
    setSuccess('');
    setShowForm(true);
  };

  // OPEN EDIT FORM
  const openEditForm = (record: MaintenanceRecord) => {
    setEditingRecord(record);

    setForm({
      resourceCode: record.resourceCode || '',
      maintenanceCategory: record.maintenanceCategory || '',
      status: record.status || 'planned',
      openedAt: record.openedAt
        ? new Date(record.openedAt).toISOString().slice(0, 10)
        : '',
      estimatedCompletionAt: record.estimatedCompletionAt
        ? new Date(record.estimatedCompletionAt).toISOString().slice(0, 10)
        : '',
      workloadHours: String(record.workloadHours ?? ''),
      notes: record.notes || '',
      justification: '',
    });

    setError('');
    setSuccess('');
    setShowForm(true);
  };

  // CLOSE FORM
  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingRecord(null);
    setForm(initialForm);
  };

  // ADD OR SUBMIT UPDATE
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const workloadHours = Number(form.workloadHours);

    if (
      !form.resourceCode.trim() ||
      !form.maintenanceCategory.trim() ||
      !form.openedAt ||
      form.workloadHours.trim() === '' ||
      !Number.isFinite(workloadHours) ||
      workloadHours < 0
    ) {
      setError('Please enter valid maintenance details.');
      return;
    }

    if (
      editingRecord &&
      form.justification.trim().length < 10
    ) {
      setError('Please provide an update justification of at least 10 characters.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const payload: Record<string, any> = {
        resourceCode: form.resourceCode.trim(),
        maintenanceCategory: form.maintenanceCategory.trim(),
        status: form.status,
        openedAt: form.openedAt,
        workloadHours,
        notes: form.notes.trim(),
        recordClassification: 'simulated',
      };

      if (form.estimatedCompletionAt) {
        payload.estimatedCompletionAt = form.estimatedCompletionAt;
      }

      if (editingRecord) {
        const recordId = editingRecord._id || editingRecord.id;

        if (!recordId) {
          throw new Error('Maintenance record ID is missing.');
        }

        await api.patch(
          `/resources/maintenance/${recordId}`,
          {
            ...payload,
            justification: form.justification.trim(),
          }
        );

        setSuccess(
          'Update submitted successfully for independent approval.'
        );
      } else {
        payload.recordCode = `MNT-${Date.now()}`;

        await api.post('/resources/maintenance', payload);

        setSuccess('Maintenance record created successfully.');
      }

      setShowForm(false);
      setEditingRecord(null);
      setForm(initialForm);

      await loadMaintenance();
    } catch (err: any) {
      console.error('MAINTENANCE SAVE ERROR:', err);
      console.error('SERVER RESPONSE:', err.response?.data);

      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to save maintenance record. Check your permissions.'
      );
    } finally {
      setSaving(false);
    }
  };

  // DELETE RECORD
  const handleDelete = async (record: MaintenanceRecord) => {
    const recordId = record._id || record.id;

    if (!recordId) {
      setError('Maintenance record ID is missing.');
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete maintenance record ${record.recordCode}?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(recordId);
      setError('');
      setSuccess('');

      await api.delete(`/resources/maintenance/${recordId}`);

      setSuccess('Maintenance record deleted successfully.');

      await loadMaintenance();
    } catch (err: any) {
      console.error('MAINTENANCE DELETE ERROR:', err);
      console.error('SERVER RESPONSE:', err.response?.data);

      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to delete maintenance record. Check your permissions.'
      );
    } finally {
      setDeletingId('');
    }
  };

  const statCards = [
    {
      label: 'Total Records',
      value: totalRecords,
      icon: Wrench,
      color: 'text-sky-300',
    },
    {
      label: 'In Progress',
      value: inProgress,
      icon: Clock,
      color: 'text-sky-300',
    },
    {
      label: 'Completed',
      value: completed,
      icon: CheckCircle2,
      color: 'text-emerald-300',
    },
    {
      label: 'Delayed',
      value: delayed,
      icon: AlertTriangle,
      color: 'text-rose-300',
    },
  ];

  return (
    <main className="min-h-screen bg-[#030b18] p-4 text-slate-100 sm:p-7">
      <div className="mx-auto max-w-[1600px] space-y-7">

        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              onClick={() => navigate('/dashboard')}
              className="mb-4 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </button>

            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-sky-400/20 bg-sky-400/10 p-3">
                <Wrench className="h-7 w-7 text-sky-300" />
              </div>

              <div>
                <h1 className="text-3xl font-bold text-white">
                  Maintenance Management
                </h1>

                <p className="mt-1 text-sm text-slate-400">
                  Aircraft maintenance planning, tracking and monitoring
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={openAddForm}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-400"
          >
            <Plus className="h-4 w-4" />
            Add Maintenance
          </button>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-300">
            <span>{error}</span>

            <button
              onClick={() => {
                setError('');
                void loadMaintenance();
              }}
              className="shrink-0 rounded-lg bg-rose-400/10 px-3 py-2 hover:bg-rose-400/20"
            >
              Retry
            </button>
          </div>
        )}

        {/* SUCCESS MESSAGE */}
        {success && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-300">
            <span>{success}</span>

            <button onClick={() => setSuccess('')}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STATISTICS */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map(card => {
            const Icon = card.icon;

            return (
              <div
                key={card.label}
                className="rounded-2xl border border-white/10 bg-[#0a1d35] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">
                    {card.label}
                  </p>

                  <Icon className={`h-5 w-5 ${card.color}`} />
                </div>

                <p className="mt-4 text-3xl font-bold text-white">
                  {card.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* MAINTENANCE TABLE */}
        <section className="rounded-2xl border border-white/10 bg-[#0a1d35] p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Maintenance Records
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Live records loaded from the AeroOpt database
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#061426] px-3">
                <Search className="h-4 w-4 text-slate-400" />

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search records..."
                  className="w-40 bg-transparent py-2 text-sm text-white outline-none placeholder:text-slate-500"
                />
              </div>

              <select
                value={filter}
                onChange={e => setFilter(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#061426] px-3 py-2 text-sm text-white outline-none"
              >
                <option value="All">All Status</option>
                <option value="planned">Planned</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="delayed">Delayed</option>
              </select>

              <button
                onClick={() => void loadMaintenance()}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#061426] px-3 py-2 text-sm text-slate-300 hover:text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="p-3">Record ID</th>
                  <th className="p-3">Aircraft / Resource</th>
                  <th className="p-3">Maintenance Task</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Opened Date</th>
                  <th className="p-3">Expected Completion</th>
                  <th className="p-3">Workload</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="p-8 text-center text-slate-400"
                    >
                      Loading maintenance records...
                    </td>
                  </tr>
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="p-8 text-center text-slate-400"
                    >
                      {records.length === 0
                        ? 'No maintenance records found in database.'
                        : 'No matching maintenance records found.'}
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map(record => {
                    const recordId = record._id || record.id || record.recordCode;

                    return (
                      <tr
                        key={recordId}
                        className="border-b border-white/5 hover:bg-white/[0.03]"
                      >
                        <td className="p-3 font-medium text-sky-300">
                          {record.recordCode}
                        </td>

                        <td className="p-3">
                          <span className="flex items-center gap-2 text-slate-300">
                            <Plane className="h-4 w-4 text-slate-400" />
                            {record.resourceCode}
                          </span>
                        </td>

                        <td className="p-3 text-white">
                          {record.maintenanceCategory}
                        </td>

                        <td className="p-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(record.status)}`}
                          >
                            {statusLabels[record.status] || record.status}
                          </span>
                        </td>

                        <td className="p-3 text-slate-300">
                          {formatDate(record.openedAt)}
                        </td>

                        <td className="p-3 text-slate-300">
                          {formatDate(record.estimatedCompletionAt)}
                        </td>

                        <td className="p-3 text-slate-300">
                          {record.workloadHours} hrs
                        </td>

                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEditForm(record)}
                              title="Edit maintenance record"
                              className="rounded-lg border border-sky-400/20 bg-sky-400/10 p-2 text-sky-300 hover:bg-sky-400/20"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            <button
                              onClick={() => void handleDelete(record)}
                              disabled={deletingId === (record._id || record.id)}
                              title="Delete maintenance record"
                              className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-2 text-rose-300 hover:bg-rose-400/20 disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ADD / EDIT MODAL */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
            <form
              onSubmit={handleSubmit}
              className="my-auto max-h-[92vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-white/10 bg-[#0a1d35] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    {editingRecord
                      ? 'Edit Maintenance Record'
                      : 'Add Maintenance Record'}
                  </h2>

                  <p className="mt-1 text-xs text-slate-400">
                    {editingRecord
                      ? 'Updates require independent approval.'
                      : 'Enter the maintenance details below.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-lg p-2 hover:bg-white/10"
                >
                  <X className="h-5 w-5 text-slate-400" />
                </button>
              </div>

              {/* RESOURCE CODE */}
              <label className="block">
                <span className="mb-1 block text-sm text-slate-300">
                  Aircraft / Resource Code
                </span>

                <input
                  required
                  value={form.resourceCode}
                  onChange={e =>
                    setForm(previous => ({
                      ...previous,
                      resourceCode: e.target.value,
                    }))
                  }
                  placeholder="Example: AC-001"
                  className="w-full rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                />
              </label>

              {/* MAINTENANCE CATEGORY */}
              <label className="block">
                <span className="mb-1 block text-sm text-slate-300">
                  Maintenance Task / Category
                </span>

                <input
                  required
                  value={form.maintenanceCategory}
                  onChange={e =>
                    setForm(previous => ({
                      ...previous,
                      maintenanceCategory: e.target.value,
                    }))
                  }
                  placeholder="Example: Engine Inspection"
                  className="w-full rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                />
              </label>

              {/* STATUS */}
              <label className="block">
                <span className="mb-1 block text-sm text-slate-300">
                  Maintenance Status
                </span>

                <select
                  value={form.status}
                  onChange={e =>
                    setForm(previous => ({
                      ...previous,
                      status: e.target.value as MaintenanceStatus,
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                >
                  <option value="planned">Planned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="delayed">Delayed</option>
                </select>
              </label>

              {/* OPENED DATE */}
              <label className="block">
                <span className="mb-1 block text-sm text-slate-300">
                  Opened Date
                </span>

                <input
                  required
                  type="date"
                  value={form.openedAt}
                  onChange={e =>
                    setForm(previous => ({
                      ...previous,
                      openedAt: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                />
              </label>

              {/* EXPECTED COMPLETION */}
              <label className="block">
                <span className="mb-1 block text-sm text-slate-300">
                  Estimated Completion Date
                </span>

                <input
                  type="date"
                  value={form.estimatedCompletionAt}
                  onChange={e =>
                    setForm(previous => ({
                      ...previous,
                      estimatedCompletionAt: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                />
              </label>

              {/* WORKLOAD */}
              <label className="block">
                <span className="mb-1 block text-sm text-slate-300">
                  Workload Hours
                </span>

                <input
                  required
                  type="number"
                  min="0"
                  step="0.1"
                  value={form.workloadHours}
                  onChange={e =>
                    setForm(previous => ({
                      ...previous,
                      workloadHours: e.target.value,
                    }))
                  }
                  placeholder="Example: 4.5"
                  className="w-full rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                />
              </label>

              {/* NOTES */}
              <label className="block">
                <span className="mb-1 block text-sm text-slate-300">
                  Notes
                </span>

                <textarea
                  maxLength={1000}
                  rows={3}
                  value={form.notes}
                  onChange={e =>
                    setForm(previous => ({
                      ...previous,
                      notes: e.target.value,
                    }))
                  }
                  placeholder="Additional maintenance details..."
                  className="w-full resize-y rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                />
              </label>

              {/* JUSTIFICATION FOR EDIT */}
              {editingRecord && (
                <label className="block">
                  <span className="mb-1 block text-sm text-slate-300">
                    Update Justification
                  </span>

                  <textarea
                    required
                    minLength={10}
                    maxLength={1000}
                    rows={3}
                    value={form.justification}
                    onChange={e =>
                      setForm(previous => ({
                        ...previous,
                        justification: e.target.value,
                      }))
                    }
                    placeholder="Explain why this maintenance record needs updating..."
                    className="w-full resize-y rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-sky-500 py-3 font-semibold text-white hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? 'Please wait...'
                  : editingRecord
                    ? 'Submit Update for Approval'
                    : 'Save Maintenance Record'}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
