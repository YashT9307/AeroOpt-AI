
import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import api from '../service/api';

export default function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!token) {
      setError('Invitation token is missing.');
      return;
    }

    if (password.length < 10) {
      setError('Password must contain at least 10 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const response = await api.post(
        '/organisations/accept-invitation',
        { token, password }
      );

      setSuccess(
        response.data.message ||
        'Your administrator account is activated.'
      );

      setPassword('');
      setConfirmPassword('');

      window.setTimeout(() => {
        navigate('/login', { replace: true });
      }, 2500);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        'Unable to activate account. Please request a new invitation.'
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    'w-full rounded-lg border border-slate-700 bg-[#0b1b2d] px-4 py-3 text-white outline-none focus:border-cyan-400';

  return (
    <div className="min-h-screen bg-[#081321] text-white flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0d1c2d] p-8 shadow-2xl">
        <p className="text-cyan-400 text-xs font-bold tracking-[0.25em]">
          AEROOPT AI SECURITY
        </p>

        <h1 className="text-3xl font-bold mt-4">
          Activate your account
        </h1>

        <p className="text-slate-400 mt-3 mb-8">
          Create a secure password for your Organisation Admin account.
        </p>

        {!token && (
          <div className="mb-5 rounded-lg bg-red-950/40 border border-red-700 p-4 text-red-300">
            Invitation token is missing. Please open the original invitation link.
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-lg bg-emerald-950/40 border border-emerald-700 p-4 text-emerald-300">
            {success}
            <p className="text-sm mt-2">
              Redirecting to login...
            </p>
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg bg-red-950/40 border border-red-700 p-4 text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm text-slate-300 mb-2">
              New password
            </label>

            <input
              className={inputClass}
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={72}
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="Minimum 10 characters"
              required
            />
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-2">
              Confirm password
            </label>

            <input
              className={inputClass}
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={72}
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              placeholder="Enter password again"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading || !token || Boolean(success)}
            className="w-full rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 py-3 font-bold text-[#061321]"
          >
            {loading ? 'Activating account...' : 'Activate Account'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link to="/login" className="text-sm text-cyan-400 hover:underline">
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
