
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../service/api';

export default function ApplyOrganisation() {
  const [form, setForm] = useState({
    name: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    requestedAdminName: '',
    requestedAdminEmail: ''
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  function updateField(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    setForm(previous => ({
      ...previous,
      [event.target.name]: event.target.value
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await api.post('/organisations/apply', form);

      setSuccess(
        response.data.message ||
        'Your organisation application has been submitted.'
      );

      setForm({
        name: '',
        contactName: '',
        contactEmail: '',
        contactPhone: '',
        requestedAdminName: '',
        requestedAdminEmail: ''
      });
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to submit application. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    'w-full rounded-lg border border-slate-700 bg-[#0b1b2d] px-4 py-3 text-white outline-none focus:border-cyan-400';

  return (
    <div className="min-h-screen bg-[#081321] text-white px-5 py-10">
      <div className="max-w-3xl mx-auto">
        <Link to="/" className="text-cyan-400 text-sm">
          ← Back to AeroOpt AI
        </Link>

        <div className="mt-8 rounded-2xl border border-slate-700 bg-[#0d1c2d] p-6 md:p-10 shadow-2xl">
          <div className="mb-8">
            <p className="text-cyan-400 text-xs font-bold tracking-[0.25em]">
              ORGANISATION ONBOARDING
            </p>

            <h1 className="text-3xl font-bold mt-3">
              Register your organisation
            </h1>

            <p className="text-slate-400 mt-3">
              Submit your aviation organisation details for System Admin review.
              Your administrator account will be created after approval.
            </p>
          </div>

          {success && (
            <div className="mb-6 rounded-lg border border-emerald-700 bg-emerald-950/50 p-4 text-emerald-300">
              {success}
            </div>
          )}

          {error && (
            <div className="mb-6 rounded-lg border border-red-700 bg-red-950/40 p-4 text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h2 className="font-semibold text-lg mb-4">
                Organisation details
              </h2>

              <div className="space-y-4">
                <input
                  className={inputClass}
                  name="name"
                  placeholder="Organisation name"
                  value={form.name}
                  onChange={updateField}
                  required
                  minLength={2}
                  maxLength={150}
                />

                <input
                  className={inputClass}
                  name="contactName"
                  placeholder="Primary contact person"
                  value={form.contactName}
                  onChange={updateField}
                  required
                />

                <input
                  className={inputClass}
                  name="contactEmail"
                  type="email"
                  placeholder="Organisation contact email"
                  value={form.contactEmail}
                  onChange={updateField}
                  required
                />

                <input
                  className={inputClass}
                  name="contactPhone"
                  type="tel"
                  placeholder="Contact phone number"
                  value={form.contactPhone}
                  onChange={updateField}
                  required
                />
              </div>
            </div>

            <div className="border-t border-slate-700 pt-6">
              <h2 className="font-semibold text-lg mb-4">
                Requested Organisation Admin
              </h2>

              <div className="space-y-4">
                <input
                  className={inputClass}
                  name="requestedAdminName"
                  placeholder="Administrator full name"
                  value={form.requestedAdminName}
                  onChange={updateField}
                  required
                />

                <input
                  className={inputClass}
                  name="requestedAdminEmail"
                  type="email"
                  placeholder="Administrator email address"
                  value={form.requestedAdminEmail}
                  onChange={updateField}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 py-3 font-bold text-[#061321] transition"
            >
              {loading ? 'Submitting application...' : 'Submit Organisation Application'}
            </button>
          </form>

          <p className="text-xs text-slate-500 mt-6 text-center">
            Submission does not automatically grant platform access.
            Approval is required from the AeroOpt AI System Admin.
          </p>
        </div>
      </div>
    </div>
  );
}
