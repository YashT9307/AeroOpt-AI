
import { useState, type FormEvent } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import {
  LockKeyhole,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  Plane,
  Activity,
  ArrowLeft,
  Building2,
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login, user, loading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#071321] text-slate-300">
        Checking your session...
      </div>
    );
  }

  if (user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
          'Login failed. Please check your email and password.'
        );
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#071321] text-white flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-6xl min-h-[650px] grid md:grid-cols-2 overflow-hidden rounded-3xl border border-white/10 bg-[#0c1b2b] shadow-2xl">

        {/* Aviation Visual Panel */}
        <section className="relative hidden md:flex flex-col justify-between overflow-hidden p-10">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url('/fighter-jet-bg.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#071321]/90 via-[#071321]/65 to-[#071321]/90" />

          <div className="relative z-10">
            <img
              src="/aeroopt-logo.webp"
              alt="AeroOpt AI"
              className="h-24 w-48 object-contain object-left"
            />

            <div className="mt-16">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-400">
                Aviation Intelligence Platform
              </p>

              <h1 className="mt-5 text-4xl font-bold leading-tight">
                Smarter Aviation.
                <span className="block text-cyan-400">
                  Stronger Operations.
                </span>
              </h1>

              <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">
                Manage aircraft, crew, maintenance and aviation governance
                through one intelligent operations platform.
              </p>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4 backdrop-blur-md">
              <Plane className="mb-3 h-5 w-5 text-cyan-400" />
              <p className="text-sm font-semibold">Fleet Intelligence</p>
              <p className="mt-1 text-xs text-slate-400">
                Aircraft monitoring
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4 backdrop-blur-md">
              <Activity className="mb-3 h-5 w-5 text-cyan-400" />
              <p className="text-sm font-semibold">Live Operations</p>
              <p className="mt-1 text-xs text-slate-400">
                Operational insights
              </p>
            </div>
          </div>
        </section>

        {/* Login Panel */}
        <section className="flex items-center justify-center p-6 sm:p-10 md:p-12">
          <div className="w-full max-w-md">

            {/* Back to Landing Page */}
            <Link
              to="/"
              className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition hover:text-cyan-400"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>

            <div className="mb-8 text-center md:text-left">
              <img
                src="/aeroopt-logo.webp"
                alt="AeroOpt AI"
                className="mx-auto mb-6 h-24 w-48 object-contain md:hidden"
              />

              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-xs text-cyan-300">
                <ShieldCheck className="h-4 w-4" />
                Secure Operations Access
              </div>

              <h2 className="text-3xl font-bold tracking-tight">
                Welcome back
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Sign in to access your aviation operations dashboard.
              </p>
            </div>

            {/* Login Error */}
            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Email address
                </label>

                <div className="flex items-center rounded-xl border border-slate-700 bg-[#071321] px-4 transition focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-400/10">
                  <Mail className="h-4 w-4 text-slate-500" />

                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    className="w-full bg-transparent px-3 py-4 text-sm text-white outline-none placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Password
                </label>

                <div className="flex items-center rounded-xl border border-slate-700 bg-[#071321] px-4 transition focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-400/10">
                  <LockKeyhole className="h-4 w-4 text-slate-500" />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-transparent px-3 py-4 text-sm text-white outline-none placeholder:text-slate-600"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="text-slate-400 transition hover:text-cyan-400"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword
                      ? <EyeOff className="h-4 w-4" />
                      : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !email || !password}
                className="w-full rounded-xl bg-cyan-400 px-4 py-4 font-bold text-slate-950 shadow-lg shadow-cyan-500/10 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? 'Signing in...' : 'Sign in to AeroOpt AI'}
              </button>
            </form>

            {/* Organisation Registration */}
            <div className="mt-7 rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/10 to-blue-500/5 p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-3">
                  <Building2 className="h-6 w-6 text-cyan-400" />
                </div>

                <div className="flex-1">
                  <h3 className="text-sm font-bold text-white">
                    Register Your Organisation
                  </h3>

                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    Is your aviation organisation new to AeroOpt AI?
                    Submit an application to get started.
                  </p>
                </div>
              </div>

              <Link
                to="/apply-organisation"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-sm font-bold text-cyan-300 transition hover:border-cyan-400 hover:bg-cyan-400/20 hover:text-cyan-200"
              >
                <Building2 className="h-4 w-4" />
                Apply for Organisation
                <ArrowLeft className="h-4 w-4 rotate-180" />
              </Link>

              <p className="mt-3 text-center text-xs text-slate-500">
                Applications are subject to System Admin approval.
              </p>
            </div>

            {/* Security Footer */}
            <div className="mt-8 flex items-center justify-center gap-2 border-t border-white/10 pt-6 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-cyan-500" />
              Secure access · Role-based permissions
            </div>

            <p className="mt-5 text-center text-xs text-slate-600">
              AeroOpt AI · Aviation Operations Management
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
