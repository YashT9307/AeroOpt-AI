
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft, RefreshCw, ShieldCheck, CheckCircle2, XCircle,
  Clock, AlertCircle, FileText,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../service/api';

type Approval = {
  _id: string;
  actionType: string;
  targetRecordId: string;
  resourceType?: string;
  proposedChanges?: Record<string, unknown>;
  justification: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy?: { name?: string; email?: string } | string;
  reviewedBy?: { name?: string; email?: string } | string;
  createdAt?: string;
  reviewedAt?: string;
};

export default function Governance() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const canReview =
    user?.role === 'system_admin' || user?.role === 'auditor';

  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState('pending');
  const [reviewing, setReviewing] = useState<Approval | null>(null);
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [reviewJustification, setReviewJustification] = useState('');
  const [saving, setSaving] = useState(false);

  const loadApprovals = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get('/governance/approvals');
      setApprovals(response.data.data || []);
    } catch (err: any) {
      setError(
        err.response?.data?.message || 'Unable to load approval requests.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  const visibleApprovals = approvals.filter((item) =>
    filter === 'all' ? true : item.status === filter,
  );

  const pendingCount = approvals.filter(
    (item) => item.status === 'pending',
  ).length;

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!reviewing) return;

    if (reviewJustification.trim().length < 10) {
      setError('Review justification must contain at least 10 characters.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const response = await api.patch(
        `/governance/approvals/${reviewing._id}/review`,
        {
          status: decision,
          justification: reviewJustification.trim(),
        },
      );

      setNotice(
        response.data.message || 'Approval review completed successfully.',
      );
      setReviewing(null);
      setReviewJustification('');
      await loadApprovals();
    } catch (err: any) {
      setError(
        err.response?.data?.message || 'Unable to submit approval review.',
      );
    } finally {
      setSaving(false);
    }
  }

  function requesterName(item: Approval) {
    if (typeof item.requestedBy === 'object' && item.requestedBy) {
      return item.requestedBy.name || item.requestedBy.email || 'Unknown user';
    }
    return item.requestedBy || 'Unknown user';
  }

  return (
    <main className="min-h-screen bg-[#030b18] p-4 text-slate-100 sm:p-7">
      <div className="mx-auto max-w-[1400px] space-y-6">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              title="Back to Dashboard"
              className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-slate-300 hover:bg-white/10"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="rounded-xl border border-sky-400/20 bg-sky-400/10 p-3">
              <ShieldCheck className="h-6 w-6 text-sky-300" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-white sm:text-3xl">
                Governance & Approvals
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Independent review and approval management
              </p>
            </div>
          </div>

          <button
            onClick={loadApprovals}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-300">
            <CheckCircle2 className="h-5 w-5" />
            {notice}
            <button onClick={() => setNotice('')} className="ml-auto">×</button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-300">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
            <button onClick={() => setError('')} className="ml-auto">×</button>
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <article className="rounded-2xl border border-sky-400/15 bg-slate-950/75 p-5">
            <p className="text-sm text-slate-400">Total Requests</p>
            <p className="mt-3 text-3xl font-bold text-sky-300">
              {approvals.length}
            </p>
          </article>

          <article className="rounded-2xl border border-amber-400/15 bg-slate-950/75 p-5">
            <p className="text-sm text-slate-400">Pending Requests</p>
            <p className="mt-3 text-3xl font-bold text-amber-300">
              {pendingCount}
            </p>
          </article>

          <article className="rounded-2xl border border-emerald-400/15 bg-slate-950/75 p-5">
            <p className="text-sm text-slate-400">Approved Requests</p>
            <p className="mt-3 text-3xl font-bold text-emerald-300">
              {approvals.filter((item) => item.status === 'approved').length}
            </p>
          </article>
        </section>

        <section className="overflow-hidden rounded-2xl border border-sky-400/15 bg-slate-950/75">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 p-5">
            <div>
              <h2 className="font-semibold text-white">Approval Registry</h2>
              <p className="mt-1 text-xs text-slate-500">
                Review submitted resource change requests
              </p>
            </div>

            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="rounded-xl border border-white/10 bg-[#071629] px-3 py-2.5 text-sm text-slate-300 outline-none"
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All Requests</option>
            </select>
          </div>

          {loading ? (
            <div className="grid min-h-56 place-items-center text-sm text-slate-400">
              <RefreshCw className="h-7 w-7 animate-spin text-sky-300" />
            </div>
          ) : visibleApprovals.length === 0 ? (
            <div className="grid min-h-56 place-items-center px-5 text-center">
              <div>
                <FileText className="mx-auto mb-3 h-9 w-9 text-slate-600" />
                <p className="font-medium text-slate-300">
                  No {filter === 'all' ? '' : filter} approval requests
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Requests will appear here when submitted.
                </p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {visibleApprovals.map((item) => (
                <article key={item._id} className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white">
                        {item.actionType}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Resource: {item.resourceType || 'General'} · ID: {item.targetRecordId}
                      </p>
                    </div>

                    <span className={`rounded-full border px-3 py-1 text-xs ${
                      item.status === 'pending'
                        ? 'border-amber-400/20 bg-amber-400/10 text-amber-300'
                        : item.status === 'approved'
                          ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300'
                          : 'border-rose-400/20 bg-rose-400/10 text-rose-300'
                    }`}>
                      {item.status}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-white/[0.03] p-3">
                      <p className="text-xs text-slate-500">Requested By</p>
                      <p className="mt-1 text-sm text-slate-200">
                        {requesterName(item)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-white/[0.03] p-3">
                      <p className="text-xs text-slate-500">Submitted</p>
                      <p className="mt-1 text-sm text-slate-200">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleString()
                          : '—'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-medium text-slate-400">
                      Request Justification
                    </p>
                    <p className="rounded-xl border border-white/5 bg-[#030b18] p-3 text-sm text-slate-300">
                      {item.justification}
                    </p>
                  </div>

                  {item.proposedChanges && (
                    <div>
                      <p className="mb-2 text-xs font-medium text-slate-400">
                        Proposed Changes
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {Object.entries(item.proposedChanges).map(([key, value]) => (
                          <div key={key} className="rounded-lg bg-white/[0.03] p-3">
                            <p className="text-xs text-slate-500">{key}</p>
                            <p className="mt-1 break-words text-sm text-slate-200">
                              {String(value)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {item.status === 'pending' && canReview && (
                    <div className="flex flex-wrap gap-2 border-t border-white/5 pt-4">
                      <button
                        onClick={() => {
                          setReviewing(item);
                          setDecision('approved');
                          setReviewJustification('');
                          setError('');
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve
                      </button>

                      <button
                        onClick={() => {
                          setReviewing(item);
                          setDecision('rejected');
                          setReviewJustification('');
                          setError('');
                        }}
                        className="inline-flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-2.5 text-sm font-semibold text-rose-300 hover:bg-rose-400/20"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </button>
                    </div>
                  )}

                  {item.status !== 'pending' && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Clock className="h-4 w-4" />
                      Reviewed {item.reviewedAt
                        ? new Date(item.reviewedAt).toLocaleString()
                        : ''}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Independent review is enforced by backend role permissions.
        </div>
      </div>

      {reviewing && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-lg rounded-2xl border border-sky-400/20 bg-[#081629] shadow-2xl">
            <div className="border-b border-white/10 p-5">
              <h2 className="text-lg font-semibold text-white">
                {decision === 'approved' ? 'Approve Request' : 'Reject Request'}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Enter your review justification (minimum 10 characters).
              </p>
            </div>

            <form onSubmit={submitReview} className="space-y-4 p-5">
              <textarea
                required
                minLength={10}
                maxLength={1000}
                rows={4}
                value={reviewJustification}
                onChange={(event) => setReviewJustification(event.target.value)}
                placeholder="Explain your approval or rejection decision..."
                className="w-full resize-none rounded-xl border border-white/10 bg-[#030b18] px-4 py-3 text-sm text-white outline-none focus:border-sky-400/50"
              />

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setReviewing(null)}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || reviewJustification.trim().length < 10}
                  className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
                    decision === 'approved'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {saving ? 'Submitting...' : `Confirm ${decision}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
