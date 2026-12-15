
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  ArrowLeft,
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Edit,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Plane,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

import api from '../service/api';
import { useAuth } from '../context/AuthContext';

type AvailabilityStatus =
  | 'available'
  | 'unavailable'
  | 'leave'
  | 'under_review';

type Classification = 'verified' | 'estimated' | 'simulated';

interface CrewMember {
  _id: string;
  personnelCode: string;
  roleCategory: string;
  availabilityStatus: AvailabilityStatus;
  qualificationValid: boolean;
  dutyAvailable: boolean;
  recordClassification: Classification;
  lastUpdatedAt?: string;
  createdAt?: string;
}

interface CrewForm {
  personnelCode: string;
  roleCategory: string;
  availabilityStatus: AvailabilityStatus;
  qualificationValid: boolean;
  dutyAvailable: boolean;
  recordClassification: Classification;
}

const initialForm: CrewForm = {
  personnelCode: '',
  roleCategory: '',
  availabilityStatus: 'available',
  qualificationValid: true,
  dutyAvailable: true,
  recordClassification: 'simulated'
};

const statusStyles: Record<AvailabilityStatus, string> = {
  available: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  unavailable: 'bg-red-500/10 text-red-400 border-red-500/20',
  leave: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  under_review: 'bg-blue-500/10 text-blue-400 border-blue-500/20'
};

function formatStatus(status: string) {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c: string) => c.toUpperCase());
}

export default function CrewManagement() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const canManage =
    user?.role === 'system_admin' ||
    user?.role === 'data_manager';

  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCrew, setEditingCrew] = useState<CrewMember | null>(null);
  const [form, setForm] = useState<CrewForm>(initialForm);
  const [justification, setJustification] = useState('');

  const fetchCrew = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const params: Record<string, string | number> = {
        page,
        limit: 10
      };

      if (statusFilter !== 'all') {
        params.availabilityStatus = statusFilter;
      }

      const response = await api.get('/resources/crew', { params });
      const result = response.data;

      setCrew(result.data || []);
      setTotalPages(result.meta?.pages || 1);
      setTotalRecords(result.meta?.total || 0);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to load crew members. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchCrew();
  }, [fetchCrew]);

  const filteredCrew = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return crew;

    return crew.filter((member) =>
      member.personnelCode.toLowerCase().includes(query) ||
      member.roleCategory.toLowerCase().includes(query)
    );
  }, [crew, search]);

  const stats = useMemo(() => ({
    available: crew.filter((c) => c.availabilityStatus === 'available').length,
    unavailable: crew.filter((c) => c.availabilityStatus === 'unavailable').length,
    onLeave: crew.filter((c) => c.availabilityStatus === 'leave').length,
    qualified: crew.filter((c) => c.qualificationValid).length
  }), [crew]);

  const openAddModal = () => {
    setEditingCrew(null);
    setForm(initialForm);
    setJustification('');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (member: CrewMember) => {
    setEditingCrew(member);

    setForm({
      personnelCode: member.personnelCode,
      roleCategory: member.roleCategory,
      availabilityStatus: member.availabilityStatus,
      qualificationValid: member.qualificationValid,
      dutyAvailable: member.dutyAvailable,
      recordClassification: member.recordClassification
    });

    setJustification('');
    setError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingCrew(null);
    setForm(initialForm);
    setJustification('');
  };

  const updateField = <K extends keyof CrewForm>(
    key: K,
    value: CrewForm[K]
  ) => {
    setForm((previous) => ({
      ...previous,
      [key]: value
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (editingCrew && justification.trim().length < 10) {
      setError('Edit justification must contain at least 10 characters.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setMessage('');

      if (editingCrew) {
        await api.patch(`/resources/crew/${editingCrew._id}`, {
          ...form,
          justification: justification.trim()
        });

        setMessage('Crew update submitted for approval successfully.');
      } else {
        await api.post('/resources/crew', form);
        setMessage('Crew member added successfully.');
      }

      setModalOpen(false);
      setEditingCrew(null);
      setForm(initialForm);
      setJustification('');

      await fetchCrew();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to save crew member. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (member: CrewMember) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete crew member ${member.personnelCode}?`
    );

    if (!confirmed) return;

    try {
      setError('');
      setMessage('');

      await api.delete(`/resources/crew/${member._id}`);

      setMessage('Crew member deleted successfully.');

      if (crew.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await fetchCrew();
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to delete crew member.'
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#081321] text-slate-100 p-4 md:p-7">
      <div className="max-w-[1500px] mx-auto space-y-7">

        {/* HEADER */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold tracking-[0.2em] uppercase mb-2">
              <Plane size={15} />
              AeroOpt AI / Operations
            </div>

            <h1 className="text-3xl font-bold tracking-tight">
              Crew Management
            </h1>

            <p className="text-slate-400 mt-2 text-sm">
              Manage personnel availability, qualifications and duty readiness.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {/* BACK TO DASHBOARD */}
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm transition"
            >
              <ArrowLeft size={16} />
              Back to Dashboard
            </button>

            <button
              onClick={fetchCrew}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm transition"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>

            {canManage && (
              <button
                onClick={openAddModal}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition"
              >
                <UserPlus size={17} />
                Add Crew Member
              </button>
            )}
          </div>
        </div>

        {/* ALERT MESSAGES */}
        {message && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-300 p-4 text-sm">
            <CheckCircle2 size={18} />
            {message}
            <button
              onClick={() => setMessage('')}
              className="ml-auto"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {error && !modalOpen && (
          <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 text-red-300 p-4 text-sm">
            <AlertCircle size={18} />
            {error}
            <button
              onClick={() => setError('')}
              className="ml-auto"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* STATISTICS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Total Crew"
            value={totalRecords}
            icon={<Users size={21} />}
            color="text-blue-400"
          />

          <StatCard
            title="Available"
            value={stats.available}
            icon={<CheckCircle2 size={21} />}
            color="text-emerald-400"
          />

          <StatCard
            title="Unavailable"
            value={stats.unavailable}
            icon={<AlertCircle size={21} />}
            color="text-red-400"
          />

          <StatCard
            title="Valid Qualifications"
            value={stats.qualified}
            icon={<ShieldCheck size={21} />}
            color="text-violet-400"
          />
        </div>

        {/* FILTERS */}
        <div className="bg-[#101f30] border border-slate-800 rounded-2xl p-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search personnel code or role..."
                className="w-full bg-[#081321] border border-slate-700 rounded-xl py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="bg-[#081321] border border-slate-700 rounded-xl px-4 py-3 text-sm outline-none focus:border-emerald-500"
            >
              <option value="all">All Availability</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
              <option value="leave">On Leave</option>
              <option value="under_review">Under Review</option>
            </select>
          </div>
        </div>

        {/* CREW TABLE */}
        <div className="bg-[#101f30] border border-slate-800 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-800">
            <div>
              <h2 className="font-semibold text-lg">Personnel Directory</h2>
              <p className="text-xs text-slate-500 mt-1">
                Showing {filteredCrew.length} of {totalRecords} records on this page
              </p>
            </div>

            <Users className="text-slate-500" size={21} />
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-slate-400">
              <RefreshCw size={25} className="animate-spin text-emerald-400" />
              <p className="text-sm">Loading crew records...</p>
            </div>
          ) : filteredCrew.length === 0 ? (
            <div className="py-20 text-center">
              <Users size={35} className="mx-auto text-slate-600 mb-3" />
              <h3 className="font-semibold text-slate-300">
                No crew members found
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Try changing your search or availability filter.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[900px]">
                  <thead className="bg-[#0b1827] text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-4">Personnel</th>
                      <th className="px-5 py-4">Role Category</th>
                      <th className="px-5 py-4">Availability</th>
                      <th className="px-5 py-4">Qualification</th>
                      <th className="px-5 py-4">Duty Status</th>
                      <th className="px-5 py-4">Classification</th>
                      {canManage && (
                        <th className="px-5 py-4 text-right">Actions</th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-800">
                    {filteredCrew.map((member) => (
                      <tr
                        key={member._id}
                        className="hover:bg-slate-800/30 transition"
                      >
                        <td className="px-5 py-4">
                          <div className="font-semibold text-sm">
                            {member.personnelCode}
                          </div>
                          <div className="text-xs text-slate-500 mt-1">
                            ID: {member._id.slice(-8).toUpperCase()}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-sm text-slate-300">
                          {member.roleCategory}
                        </td>

                        <td className="px-5 py-4">
                          <span className={`inline-flex px-2.5 py-1 rounded-full border text-xs font-medium ${statusStyles[member.availabilityStatus]}`}>
                            {formatStatus(member.availabilityStatus)}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <StatusIndicator
                            active={member.qualificationValid}
                            yes="Valid"
                            no="Expired"
                          />
                        </td>

                        <td className="px-5 py-4">
                          <StatusIndicator
                            active={member.dutyAvailable}
                            yes="Ready"
                            no="Not Ready"
                          />
                        </td>

                        <td className="px-5 py-4 text-xs text-slate-400 capitalize">
                          {member.recordClassification || 'simulated'}
                        </td>

                        {canManage && (
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => openEditModal(member)}
                                title="Submit edit for approval"
                                className="p-2 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition"
                              >
                                <Edit size={16} />
                              </button>

                              <button
                                onClick={() => handleDelete(member)}
                                title="Delete crew member"
                                className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION */}
              <div className="flex items-center justify-between p-4 border-t border-slate-800">
                <p className="text-xs text-slate-500">
                  Page {page} of {totalPages}
                </p>

                <div className="flex gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="p-2 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-800"
                  >
                    <ChevronLeft size={17} />
                  </button>

                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="p-2 rounded-lg border border-slate-700 disabled:opacity-30 hover:bg-slate-800"
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* ADD / EDIT MODAL */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-xl bg-[#101f30] border border-slate-700 rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">

              <div className="flex items-center justify-between p-5 border-b border-slate-800">
                <div>
                  <h2 className="text-xl font-bold">
                    {editingCrew ? 'Edit Crew Member' : 'Add Crew Member'}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {editingCrew
                      ? 'Changes will be submitted for approval.'
                      : 'Enter the new personnel details.'}
                  </p>
                </div>

                <button
                  onClick={closeModal}
                  disabled={saving}
                  className="p-2 rounded-lg hover:bg-slate-800 text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-5 space-y-4">
                {error && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-300 rounded-lg p-3 text-sm">
                    {error}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField label="Personnel Code">
                    <input
                      required
                      minLength={2}
                      maxLength={40}
                      value={form.personnelCode}
                      onChange={(e) => updateField('personnelCode', e.target.value)}
                      placeholder="e.g. CRW-001"
                      className="form-input"
                    />
                  </FormField>

                  <FormField label="Role Category">
                    <input
                      required
                      minLength={2}
                      maxLength={80}
                      value={form.roleCategory}
                      onChange={(e) => updateField('roleCategory', e.target.value)}
                      placeholder="e.g. Pilot"
                      className="form-input"
                    />
                  </FormField>

                  <FormField label="Availability Status">
                    <select
                      value={form.availabilityStatus}
                      onChange={(e) => updateField('availabilityStatus', e.target.value as AvailabilityStatus)}
                      className="form-input"
                    >
                      <option value="available">Available</option>
                      <option value="unavailable">Unavailable</option>
                      <option value="leave">On Leave</option>
                      <option value="under_review">Under Review</option>
                    </select>
                  </FormField>

                  <FormField label="Record Classification">
                    <select
                      value={form.recordClassification}
                      onChange={(e) => updateField('recordClassification', e.target.value as Classification)}
                      className="form-input"
                    >
                      <option value="simulated">Simulated</option>
                      <option value="estimated">Estimated</option>
                      <option value="verified">Verified</option>
                    </select>
                  </FormField>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between gap-3 p-4 bg-[#081321] border border-slate-700 rounded-xl">
                    <span>
                      <span className="block text-sm font-medium">Qualification Valid</span>
                      <span className="block text-xs text-slate-500 mt-1">Personnel qualification status</span>
                    </span>

                    <input
                      type="checkbox"
                      checked={form.qualificationValid}
                      onChange={(e) => updateField('qualificationValid', e.target.checked)}
                      className="accent-emerald-500 w-4 h-4"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-4 bg-[#081321] border border-slate-700 rounded-xl">
                    <span>
                      <span className="block text-sm font-medium">Duty Available</span>
                      <span className="block text-xs text-slate-500 mt-1">Available for assigned duty</span>
                    </span>

                    <input
                      type="checkbox"
                      checked={form.dutyAvailable}
                      onChange={(e) => updateField('dutyAvailable', e.target.checked)}
                      className="accent-emerald-500 w-4 h-4"
                    />
                  </label>
                </div>

                {editingCrew && (
                  <FormField label="Edit Justification (minimum 10 characters)">
                    <textarea
                      required
                      minLength={10}
                      maxLength={1000}
                      rows={3}
                      value={justification}
                      onChange={(e) => setJustification(e.target.value)}
                      placeholder="Explain why this crew record needs to be changed..."
                      className="form-input resize-none"
                    />
                  </FormField>
                )}

                <div className="flex justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm disabled:opacity-50"
                  >
                    {saving
                      ? 'Saving...'
                      : editingCrew
                        ? 'Submit for Approval'
                        : 'Create Crew Member'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>

      <style>{`
        .form-input {
          width: 100%;
          background: #081321;
          border: 1px solid #334155;
          border-radius: 10px;
          padding: 11px 12px;
          color: #e2e8f0;
          font-size: 13px;
          outline: none;
        }
        .form-input:focus {
          border-color: #10b981;
        }
        .form-input option {
          background: #101f30;
        }
      `}</style>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  color
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="bg-[#101f30] border border-slate-800 rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <span className={color}>{icon}</span>
      </div>
      <p className="text-3xl font-bold mt-4">{value}</p>
      <p className="text-xs text-slate-500 mt-1">Current page data where applicable</p>
    </div>
  );
}

function StatusIndicator({
  active,
  yes,
  no
}: {
  active: boolean;
  yes: string;
  no: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${active ? 'text-emerald-400' : 'text-red-400'}`}>
      {active ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
      {active ? yes : no}
    </span>
  );
}

function FormField({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-xs font-medium text-slate-300">{label}</span>
      {children}
    </label>
  );
}
