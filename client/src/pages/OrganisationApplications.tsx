
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import api from '../service/api';

interface Organisation {
  _id: string;
  name: string;
  status: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  requestedAdminName: string;
  requestedAdminEmail: string;
  rejectionReason?: string;
  createdAt?: string;
}

type FilterStatus = 'all' | 'pending' | 'active' | 'rejected' | 'suspended';

export default function OrganisationApplications() {
  const navigate = useNavigate();

  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [filter, setFilter] = useState<FilterStatus>('pending');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadOrganisations = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get('/organisations', {
        params: filter === 'all' ? {} : { status: filter },
      });

      setOrganisations(response.data.data || []);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to load organisation applications.'
      );
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadOrganisations();
  }, [loadOrganisations]);

  async function reviewOrganisation(
    organisation: Organisation,
    action: 'approve' | 'reject'
  ) {
    let rejectionReason: string | undefined;

    if (action === 'reject') {
      const reason = window.prompt(
        'Enter the reason for rejecting this application:'
      );

      if (reason === null) return;

      if (reason.trim().length < 3) {
        setError('Please enter a valid rejection reason.');
        return;
      }

      rejectionReason = reason.trim();
    }

    const confirmed = window.confirm(
      action === 'approve'
        ? `Approve ${organisation.name} and create its Organisation Admin account?`
        : `Reject ${organisation.name}?`
    );

    if (!confirmed) return;

    setActionId(organisation._id);
    setError('');
    setMessage('');

    try {
      const response = await api.patch(
        `/organisations/${organisation._id}/review`,
        { action, rejectionReason }
      );

      setMessage(
        response.data.message || 'Application updated successfully.'
      );

      await loadOrganisations();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to process organisation application.'
      );
    } finally {
      setActionId('');
    }
  }

  async function resendInvitation(organisation: Organisation) {
    const confirmed = window.confirm(
      `Resend administrator invitation to ${organisation.requestedAdminEmail}?`
    );

    if (!confirmed) return;

    setActionId(organisation._id);
    setError('');
    setMessage('');

    try {
      const response = await api.post(
        `/organisations/${organisation._id}/resend-invitation`
      );

      setMessage(
        response.data.message || 'Invitation resent successfully.'
      );
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to resend administrator invitation.'
      );
    } finally {
      setActionId('');
    }
  }

  const statusClass = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-emerald-500/15 text-emerald-400';
      case 'pending':
        return 'bg-amber-500/15 text-amber-400';
      case 'rejected':
        return 'bg-red-500/15 text-red-400';
      case 'suspended':
        return 'bg-slate-500/15 text-slate-300';
      default:
        return 'bg-slate-700 text-slate-300';
    }
  };

  return (
    <div className="min-h-screen bg-[#081321] text-white px-5 py-8 md:px-10">
      <div className="max-w-6xl mx-auto">

        {/* Admin Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <button
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0d1c2d] px-5 py-3 text-sm font-semibold text-slate-300 transition hover:border-cyan-500 hover:bg-cyan-950/30 hover:text-cyan-300"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Admin Dashboard
          </button>

          <div className="flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-300">
            <ShieldCheck className="h-4 w-4" />
            SYSTEM ADMIN
          </div>
        </div>

        {/* Page Header */}
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <p className="text-cyan-400 text-xs tracking-[0.25em] font-bold">
              PLATFORM ADMINISTRATION
            </p>

            <div className="flex items-center gap-3 mt-2">
              <Building2 className="h-7 w-7 text-cyan-400" />

              <h1 className="text-3xl font-bold">
                Organisation Management
              </h1>
            </div>

            <p className="text-slate-400 mt-2">
              Review and manage aviation organisation onboarding requests.
            </p>
          </div>

          <button
            onClick={() => void loadOrganisations()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-700 px-5 py-3 text-cyan-300 transition hover:bg-cyan-950/40 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh applications
          </button>
        </div>

        {/* Application Filters */}
        <div className="flex flex-wrap gap-2 mb-6">
          {(
            ['pending', 'active', 'rejected', 'suspended', 'all'] as FilterStatus[]
          ).map(status => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`rounded-lg px-4 py-2 text-sm capitalize transition ${
                filter === status
                  ? 'bg-cyan-500 text-[#061321] font-bold'
                  : 'bg-[#14263a] text-slate-300 hover:bg-[#20364d]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        {/* Success Message */}
        {message && (
          <div className="mb-5 rounded-lg border border-emerald-700 bg-emerald-950/40 p-4 text-emerald-300">
            {message}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-5 rounded-lg border border-red-700 bg-red-950/40 p-4 text-red-300">
            {error}
          </div>
        )}

        {/* Organisation Applications */}
        {loading ? (
          <div className="text-center py-20 text-slate-400">
            Loading organisation applications...
          </div>
        ) : organisations.length === 0 ? (
          <div className="rounded-xl border border-slate-700 bg-[#0d1c2d] p-12 text-center">
            <Building2 className="h-12 w-12 text-slate-600 mx-auto mb-4" />

            <h2 className="text-xl font-semibold">
              No applications found
            </h2>

            <p className="text-slate-400 mt-2">
              There are no {filter === 'all' ? '' : filter} organisation applications.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {organisations.map(organisation => (
              <div
                key={organisation._id}
                className="rounded-xl border border-slate-700 bg-[#0d1c2d] p-6"
              >
                <div className="flex flex-wrap justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold">
                      {organisation.name}
                    </h2>

                    <p className="text-sm text-slate-400 mt-1">
                      Application ID: {organisation._id}
                    </p>
                  </div>

                  <span
                    className={`h-fit rounded-full px-4 py-2 text-xs font-bold uppercase ${statusClass(organisation.status)}`}
                  >
                    {organisation.status}
                  </span>
                </div>

                <div className="grid md:grid-cols-2 gap-5 mt-6">
                  <div className="rounded-lg bg-[#091727] p-4">
                    <h3 className="text-cyan-400 text-sm font-semibold mb-3">
                      Organisation Contact
                    </h3>

                    <p className="text-sm text-slate-300">
                      Name: {organisation.contactName}
                    </p>

                    <p className="text-sm text-slate-300 mt-2">
                      Email: {organisation.contactEmail}
                    </p>

                    <p className="text-sm text-slate-300 mt-2">
                      Phone: {organisation.contactPhone || 'Not provided'}
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#091727] p-4">
                    <h3 className="text-cyan-400 text-sm font-semibold mb-3">
                      Requested Administrator
                    </h3>

                    <p className="text-sm text-slate-300">
                      Name: {organisation.requestedAdminName}
                    </p>

                    <p className="text-sm text-slate-300 mt-2 break-all">
                      Email: {organisation.requestedAdminEmail}
                    </p>
                  </div>
                </div>

                {organisation.rejectionReason && (
                  <p className="text-sm text-red-300 mt-4">
                    Rejection reason: {organisation.rejectionReason}
                  </p>
                )}

                {/* Approve / Reject */}
                {organisation.status === 'pending' && (
                  <div className="flex flex-wrap gap-3 mt-6">
                    <button
                      disabled={actionId === organisation._id}
                      onClick={() =>
                        void reviewOrganisation(organisation, 'approve')
                      }
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-5 py-3 text-sm font-bold disabled:opacity-50"
                    >
                      {actionId === organisation._id
                        ? 'Processing...'
                        : 'Approve organisation'}
                    </button>

                    <button
                      disabled={actionId === organisation._id}
                      onClick={() =>
                        void reviewOrganisation(organisation, 'reject')
                      }
                      className="rounded-lg bg-red-600 hover:bg-red-500 px-5 py-3 text-sm font-bold disabled:opacity-50"
                    >
                      Reject application
                    </button>
                  </div>
                )}

                {/* Resend Invitation */}
                {organisation.status === 'active' && (
                  <div className="mt-6">
                    <button
                      disabled={actionId === organisation._id}
                      onClick={() => void resendInvitation(organisation)}
                      className="rounded-lg border border-cyan-600 text-cyan-300 hover:bg-cyan-950/40 px-5 py-3 text-sm font-semibold disabled:opacity-50"
                    >
                      {actionId === organisation._id
                        ? 'Sending...'
                        : 'Resend Admin Invitation'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
