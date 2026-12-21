
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Plane, Plus, Search, RefreshCw, Pencil, Trash2, X,
  ChevronLeft, ChevronRight, AlertCircle, CheckCircle2,
  ArrowLeft, ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../service/api';

type Aircraft = {
  _id: string;
  resourceCode: string;
  category: string;
  availabilityStatus: 'available' | 'unavailable' | 'under_review';
  maintenanceStatus: 'clear' | 'scheduled' | 'in_progress' | 'overdue';
  recordClassification: 'verified' | 'estimated' | 'simulated';
  lastUpdatedAt?: string;
};

type AircraftForm = {
  resourceCode: string;
  category: string;
  availabilityStatus: Aircraft['availabilityStatus'];
  maintenanceStatus: Aircraft['maintenanceStatus'];
  recordClassification: Aircraft['recordClassification'];
};

const emptyForm: AircraftForm = {
  resourceCode: '',
  category: '',
  availabilityStatus: 'available',
  maintenanceStatus: 'clear',
  recordClassification: 'simulated',
};

const statusStyle: Record<string, string> = {
  available: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20',
  unavailable: 'bg-rose-400/10 text-rose-300 border-rose-400/20',
  under_review: 'bg-amber-400/10 text-amber-300 border-amber-400/20',
  clear: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20',
  scheduled: 'bg-sky-400/10 text-sky-300 border-sky-400/20',
  in_progress: 'bg-amber-400/10 text-amber-300 border-amber-400/20',
  overdue: 'bg-rose-400/10 text-rose-300 border-rose-400/20',
};

function StatusBadge({ value }: { value: string }) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyle[value] || 'border-slate-500/20 bg-slate-500/10 text-slate-300'}`}>
      {value.replace(/_/g, ' ')}
    </span>
  );
}

export default function FleetManagement() {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Organisation Admin can manage their organisation's aircraft.
  const canManage = [
    'system_admin',
    'organization_admin',
    'data_manager',
  ].includes(user?.role || '');

  const [aircraft, setAircraft] = useState<Aircraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAircraft, setEditingAircraft] = useState<Aircraft | null>(null);
  const [form, setForm] = useState<AircraftForm>(emptyForm);
  const [justification, setJustification] = useState('');

  const loadAircraft = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get('/resources/aircraft', {
        params: {
          page,
          limit: 10,
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        },
      });

      setAircraft(response.data.data || []);
      setTotalPages(response.data.meta?.pages || 1);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to load aircraft records.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadAircraft();
  }, [loadAircraft]);

  const filteredAircraft = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return aircraft;

    return aircraft.filter((item) =>
      [
        item.resourceCode,
        item.category,
        item.availabilityStatus,
        item.maintenanceStatus,
      ].some((value) => value.toLowerCase().includes(term)),
    );
  }, [aircraft, search]);

  const openAddModal = () => {
    setEditingAircraft(null);
    setForm(emptyForm);
    setJustification('');
    setError('');
    setNotice('');
    setModalOpen(true);
  };

  const openEditModal = (item: Aircraft) => {
    setEditingAircraft(item);
    setForm({
      resourceCode: item.resourceCode,
      category: item.category,
      availabilityStatus: item.availabilityStatus,
      maintenanceStatus: item.maintenanceStatus,
      recordClassification: item.recordClassification,
    });
    setJustification('');
    setError('');
    setNotice('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingAircraft(null);
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    try {
      if (editingAircraft) {
        await api.patch(`/resources/aircraft/${editingAircraft._id}`, {
          ...form,
          justification: justification.trim(),
        });

        setNotice('Update submitted for independent approval.');
      } else {
        await api.post('/resources/aircraft', form);
        setNotice('Aircraft record created successfully.');
      }

      setModalOpen(false);
      setEditingAircraft(null);
      setForm(emptyForm);
      await loadAircraft();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to save aircraft record.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: Aircraft) {
    const confirmed = window.confirm(
      `Delete aircraft record "${item.resourceCode}"? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      await api.delete(`/resources/aircraft/${item._id}`);
      setNotice(`${item.resourceCode} deleted successfully.`);
      await loadAircraft();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to delete aircraft record.');
    }
  }

  const total = aircraft.length;
  const available = aircraft.filter(
    (item) => item.availabilityStatus === 'available',
  ).length;
  const unavailable = aircraft.filter(
    (item) => item.availabilityStatus === 'unavailable',
  ).length;
  const underReview = aircraft.filter(
    (item) => item.availabilityStatus === 'under_review',
  ).length;

  return (
    <main className="min-h-screen bg-[#030b18] p-4 text-slate-100 sm:p-7">
      <div className="mx-auto max-w-[1500px] space-y-6">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-300 transition hover:border-sky-400/30 hover:text-white"
              title="Back to Dashboard"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-sky-400/20 bg-sky-400/10 p-3">
                <Plane className="h-6 w-6 text-sky-300" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white sm:text-3xl">
                  Fleet Management
                </h1>
                <p className="mt-1 text-xs text-slate-400">
                  Aircraft records and operational availability
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={loadAircraft}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            {canManage && (
              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-400"
              >
                <Plus className="h-4 w-4" />
                Add Aircraft
              </button>
            )}
          </div>
        </header>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            {notice}
            <button onClick={() => setNotice('')} className="ml-auto">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-300">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
            <button onClick={() => setError('')} className="ml-auto">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: 'Total Aircraft', value: total, color: 'text-sky-300' },
            { label: 'Available', value: available, color: 'text-emerald-300' },
            { label: 'Unavailable', value: unavailable, color: 'text-rose-300' },
            { label: 'Under Review', value: underReview, color: 'text-amber-300' },
          ].map((stat) => (
            <article
              key={stat.label}
              className="rounded-2xl border border-sky-400/15 bg-slate-950/75 p-5"
            >
              <p className="text-sm text-slate-400">{stat.label}</p>
              <p className={`mt-3 text-3xl font-bold ${stat.color}`}>
                {stat.value}
              </p>
            </article>
          ))}
        </section>

        <section className="overflow-hidden rounded-2xl border border-sky-400/15 bg-slate-950/75">
          <div className="flex flex-col gap-3 border-b border-white/5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-white">Aircraft Registry</h2>
              <p className="mt-1 text-xs text-slate-500">
                Live records retrieved from the AeroOpt AI database
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search aircraft..."
                  className="w-full rounded-xl border border-white/10 bg-[#071629] py-2.5 pl-9 pr-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-400/50 sm:w-56"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-white/10 bg-[#071629] px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-sky-400/50"
              >
                <option value="all">All Statuses</option>
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
                <option value="under_review">Under Review</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid min-h-64 place-items-center text-sm text-slate-400">
              <div className="text-center">
                <RefreshCw className="mx-auto mb-3 h-7 w-7 animate-spin text-sky-300" />
                Loading aircraft records...
              </div>
            </div>
          ) : filteredAircraft.length === 0 ? (
            <div className="grid min-h-64 place-items-center px-5 text-center">
              <div>
                <Plane className="mx-auto mb-3 h-9 w-9 text-slate-600" />
                <p className="font-medium text-slate-300">
                  No aircraft records found
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Try another search or add a new aircraft record.
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-white/[0.03] text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Resource Code</th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Availability</th>
                    <th className="px-5 py-4">Maintenance</th>
                    <th className="px-5 py-4">Classification</th>
                    <th className="px-5 py-4">Last Updated</th>
                    {canManage && <th className="px-5 py-4">Actions</th>}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/5">
                  {filteredAircraft.map((item) => (
                    <tr key={item._id} className="transition hover:bg-white/[0.025]">
                      <td className="px-5 py-4 font-semibold text-white">
                        {item.resourceCode}
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-300">
                        {item.category}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge value={item.availabilityStatus} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge value={item.maintenanceStatus} />
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-xs capitalize text-slate-400">
                          {item.recordClassification}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">
                        {item.lastUpdatedAt
                          ? new Date(item.lastUpdatedAt).toLocaleDateString()
                          : '—'}
                      </td>

                      {canManage && (
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEditModal(item)}
                              title="Request update"
                              className="rounded-lg border border-sky-400/20 p-2 text-sky-300 hover:bg-sky-400/10"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(item)}
                              title="Delete aircraft"
                              className="rounded-lg border border-rose-400/20 p-2 text-rose-300 hover:bg-rose-400/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-white/5 px-5 py-4">
            <p className="text-xs text-slate-500">
              Page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={page <= 1 || loading}
                className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                disabled={page >= totalPages || loading}
                className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5 disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Role-based access control is enforced by the backend.
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-xl rounded-2xl border border-sky-400/20 bg-[#081629] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {editingAircraft ? 'Request Aircraft Update' : 'Add New Aircraft'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {editingAircraft
                    ? 'Changes will require independent approval.'
                    : 'Enter aircraft resource details.'}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-400">
                  Resource Code
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={40}
                  value={form.resourceCode}
                  onChange={(event) =>
                    setForm({ ...form, resourceCode: event.target.value })
                  }
                  placeholder="e.g. AC-001"
                  className="w-full rounded-xl border border-white/10 bg-[#030b18] px-4 py-3 text-sm text-white outline-none focus:border-sky-400/50"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-400">
                  Aircraft Category
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value })
                  }
                  placeholder="e.g. Fighter Aircraft"
                  className="w-full rounded-xl border border-white/10 bg-[#030b18] px-4 py-3 text-sm text-white outline-none focus:border-sky-400/50"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-400">
                    Availability Status
                  </label>
                  <select
                    value={form.availabilityStatus}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        availabilityStatus: event.target.value as AircraftForm['availabilityStatus'],
                      })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#030b18] px-3 py-3 text-sm text-white outline-none focus:border-sky-400/50"
                  >
                    <option value="available">Available</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="under_review">Under Review</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-400">
                    Maintenance Status
                  </label>
                  <select
                    value={form.maintenanceStatus}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        maintenanceStatus: event.target.value as AircraftForm['maintenanceStatus'],
                      })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#030b18] px-3 py-3 text-sm text-white outline-none focus:border-sky-400/50"
                  >
                    <option value="clear">Clear</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="in_progress">In Progress</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-400">
                  Record Classification
                </label>
                <select
                  value={form.recordClassification}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      recordClassification: event.target.value as AircraftForm['recordClassification'],
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#030b18] px-3 py-3 text-sm text-white outline-none focus:border-sky-400/50"
                >
                  <option value="simulated">Simulated</option>
                  <option value="estimated">Estimated</option>
                  <option value="verified">Verified</option>
                </select>
              </div>

              {editingAircraft && (
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-400">
                    Update Justification
                  </label>
                  <textarea
                    required
                    minLength={10}
                    maxLength={500}
                    value={justification}
                    onChange={(event) => setJustification(event.target.value)}
                    placeholder="Enter at least 10 characters explaining the update..."
                    rows={3}
                    className="w-full resize-none rounded-xl border border-white/10 bg-[#030b18] px-4 py-3 text-sm text-white outline-none focus:border-sky-400/50"
                  />
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-white/5 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
                >
                  {saving && <RefreshCw className="h-4 w-4 animate-spin" />}
                  {saving
                    ? 'Saving...'
                    : editingAircraft
                      ? 'Submit for Approval'
                      : 'Create Aircraft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
