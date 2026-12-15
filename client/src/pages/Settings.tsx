
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  ArrowLeft,
  User,
  Mail,
  ShieldCheck,
  Lock,
  LogOut,
  Save,
  Edit,
  X,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Loader2,
} from 'lucide-react';

import api from '../service/api';
import { useAuth, type AuthUser } from '../context/AuthContext';

export default function Settings() {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();

  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setEmail(user?.email || '');
  }, [user]);

  const roleLabel = user?.role
    ? user.role
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (letter: string) => letter.toUpperCase())
    : 'Not available';

  const clearMessages = () => {
    setMessage('');
    setError('');
  };

  // UPDATE PROFILE
  const handleProfileUpdate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearMessages();

    if (!name.trim() || !email.trim()) {
      setError('Name and email are required.');
      return;
    }

    try {
      setSavingProfile(true);

      const response = await api.patch('/auth/profile', {
        name: name.trim(),
        email: email.trim(),
      });

      const updatedUser = response.data?.data?.user as AuthUser | undefined;

      if (!updatedUser) {
        throw new Error('Invalid profile update response.');
      }

      updateUser(updatedUser);

      setName(updatedUser.name);
      setEmail(updatedUser.email);
      setEditingProfile(false);

      setMessage(
        response.data.message || 'Profile updated successfully.'
      );
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to update profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // CHANGE PASSWORD
  const handlePasswordChange = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    clearMessages();

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Please fill in all password fields.');
      return;
    }

    if (newPassword.length < 10) {
      setError('New password must contain at least 10 characters.');
      return;
    }

    if (newPassword.length > 72) {
      setError('New password cannot exceed 72 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    if (currentPassword === newPassword) {
      setError('New password must be different from current password.');
      return;
    }

    try {
      setChangingPassword(true);

      const response = await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      setMessage(
        response.data.message ||
        'Password changed successfully. Please log in again.'
      );

      // Backend invalidates the refresh session.
      // Clear local authentication and return to login.
      await logout();
      navigate('/login', { replace: true });
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to change password.'
      );
    } finally {
      setChangingPassword(false);
    }
  };

  // LOGOUT
  const handleLogout = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to logout?'
    );

    if (!confirmed) return;

    try {
      setLoggingOut(true);
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#061326] text-white p-4 md:p-8">
      <div className="max-w-5xl mx-auto">

        {/* HEADER */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center gap-2 text-slate-400 hover:text-white mb-4 transition"
            >
              <ArrowLeft size={18} />
              Back to Dashboard
            </button>

            <h1 className="text-3xl font-bold">
              Settings
            </h1>

            <p className="text-slate-400 mt-2">
              Manage your profile, security and account.
            </p>
          </div>

          <div className="hidden sm:flex items-center justify-center w-14 h-14 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
            <ShieldCheck className="text-cyan-400" size={28} />
          </div>
        </div>

        {/* SUCCESS MESSAGE */}
        {message && (
          <div className="mb-6 p-4 rounded-xl border border-green-500/30 bg-green-500/10 text-green-400 flex items-center gap-3">
            <CheckCircle2 size={20} />
            <span>{message}</span>
          </div>
        )}

        {/* ERROR MESSAGE */}
        {error && (
          <div className="mb-6 p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 flex items-center gap-3">
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {/* PROFILE INFORMATION */}
        <section className="bg-[#0b1c32] border border-slate-700/60 rounded-2xl p-5 md:p-7 mb-6">

          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <User className="text-cyan-400" size={21} />
                Profile Information
              </h2>

              <p className="text-sm text-slate-400 mt-1">
                Manage your personal account details.
              </p>
            </div>

            {!editingProfile && (
              <button
                onClick={() => {
                  clearMessages();
                  setEditingProfile(true);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 transition"
              >
                <Edit size={16} />
                Edit
              </button>
            )}
          </div>

          {editingProfile ? (
            <form onSubmit={handleProfileUpdate} className="space-y-5">

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Full Name
                </label>

                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                  className="w-full bg-[#061326] border border-slate-600 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-400"
                  placeholder="Enter your name"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Email Address
                </label>

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={254}
                  required
                  className="w-full bg-[#061326] border border-slate-600 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-400"
                  placeholder="Enter your email"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 disabled:opacity-50 transition"
                >
                  {savingProfile ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}

                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setName(user?.name || '');
                    setEmail(user?.email || '');
                    setEditingProfile(false);
                    clearMessages();
                  }}
                  disabled={savingProfile}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-700 text-white hover:bg-slate-600 transition"
                >
                  <X size={17} />
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

              <div className="p-4 bg-[#061326] rounded-xl border border-slate-700/50">
                <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
                  <User size={16} />
                  Full Name
                </div>

                <p className="font-medium break-words">
                  {user?.name || 'Not available'}
                </p>
              </div>

              <div className="p-4 bg-[#061326] rounded-xl border border-slate-700/50">
                <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
                  <Mail size={16} />
                  Email Address
                </div>

                <p className="font-medium break-words">
                  {user?.email || 'Not available'}
                </p>
              </div>

              <div className="p-4 bg-[#061326] rounded-xl border border-slate-700/50">
                <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
                  <ShieldCheck size={16} />
                  Account Role
                </div>

                <p className="font-medium">
                  {roleLabel}
                </p>
              </div>

              <div className="p-4 bg-[#061326] rounded-xl border border-slate-700/50">
                <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
                  <KeyRound size={16} />
                  User ID
                </div>

                <p className="font-medium text-sm break-all">
                  {user?.id || 'Not available'}
                </p>
              </div>

            </div>
          )}
        </section>

        {/* SECURITY AND ACCESS */}
        <section className="bg-[#0b1c32] border border-slate-700/60 rounded-2xl p-5 md:p-7 mb-6">

          <div className="mb-6">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Lock className="text-cyan-400" size={21} />
              Security & Access
            </h2>

            <p className="text-sm text-slate-400 mt-1">
              Change your account password securely.
            </p>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-5">

            <div>
              <label className="block text-sm text-slate-300 mb-2">
                Current Password
              </label>

              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                maxLength={72}
                required
                className="w-full bg-[#061326] border border-slate-600 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-400"
                placeholder="Enter current password"
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-2">
                New Password
              </label>

              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                minLength={10}
                maxLength={72}
                required
                className="w-full bg-[#061326] border border-slate-600 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-400"
                placeholder="Enter new password (minimum 10 characters)"
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-2">
                Confirm New Password
              </label>

              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                minLength={10}
                maxLength={72}
                required
                className="w-full bg-[#061326] border border-slate-600 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-400"
                placeholder="Confirm new password"
              />
            </div>

            <button
              type="submit"
              disabled={changingPassword}
              className="flex items-center gap-2 px-5 py-3 rounded-lg bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 disabled:opacity-50 transition"
            >
              {changingPassword ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Lock size={17} />
              )}

              {changingPassword ? 'Changing Password...' : 'Change Password'}
            </button>

          </form>
        </section>

        {/* ACCOUNT MANAGEMENT */}
        <section className="bg-[#0b1c32] border border-red-500/20 rounded-2xl p-5 md:p-7">

          <h2 className="text-xl font-semibold flex items-center gap-2 mb-2">
            <LogOut className="text-red-400" size={21} />
            Account Management
          </h2>

          <p className="text-sm text-slate-400 mb-5">
            Sign out of your AeroOpt AI account on this session.
          </p>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex items-center gap-2 px-5 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 disabled:opacity-50 transition"
          >
            {loggingOut ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <LogOut size={17} />
            )}

            {loggingOut ? 'Logging out...' : 'Logout'}
          </button>

        </section>

        {/* FOOTER */}
        <div className="text-center text-xs text-slate-500 mt-8">
          AeroOpt AI · Secure Account Settings
        </div>

      </div>
    </div>
  );
}
