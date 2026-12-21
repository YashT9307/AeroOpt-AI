
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const FleetManagement = lazy(() => import('./pages/FleetManagement'));
const CrewManagement = lazy(() => import('./pages/CrewManagement'));
const Maintenance = lazy(() => import('./pages/Maintenance'));
const Governance = lazy(() => import('./pages/Governance'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));

const ApplyOrganisation = lazy(
  () => import('./pages/ApplyOrganisation')
);
const AcceptInvitation = lazy(
  () => import('./pages/AcceptInvitation')
);
const OrganisationApplications = lazy(
  () => import('./pages/OrganisationApplications')
);

function LoadingScreen() {
  return (
    <div className="min-h-screen grid place-items-center bg-[#081321] text-slate-300">
      <div className="text-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-cyan-400 mx-auto mb-4" />
        <p className="text-sm tracking-wide">Loading AeroOpt AI...</p>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  return user ? children : <Navigate to="/login" replace />;
}

function SystemAdminRoute({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  if (!user) return <Navigate to="/login" replace />;

  if (user.role !== 'system_admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route
          path="/"
          element={user ? <Navigate to="/dashboard" replace /> : <Landing />}
        />

        <Route
          path="/login"
          element={user ? <Navigate to="/dashboard" replace /> : <Login />}
        />

        <Route
          path="/apply-organisation"
          element={<ApplyOrganisation />}
        />

        <Route
          path="/accept-invitation"
          element={<AcceptInvitation />}
        />

        <Route
          path="/organisations"
          element={
            <SystemAdminRoute>
              <OrganisationApplications />
            </SystemAdminRoute>
          }
        />

        <Route
          path="/dashboard"
          element={<ProtectedRoute><Dashboard /></ProtectedRoute>}
        />

        <Route
          path="/fleet"
          element={<ProtectedRoute><FleetManagement /></ProtectedRoute>}
        />

        <Route
          path="/crew"
          element={<ProtectedRoute><CrewManagement /></ProtectedRoute>}
        />

        <Route
          path="/maintenance"
          element={<ProtectedRoute><Maintenance /></ProtectedRoute>}
        />

        <Route
          path="/inventory"
          element={<ProtectedRoute><Inventory /></ProtectedRoute>}
        />

        <Route
          path="/governance"
          element={<ProtectedRoute><Governance /></ProtectedRoute>}
        />

        <Route
          path="/analytics"
          element={<ProtectedRoute><Analytics /></ProtectedRoute>}
        />

        <Route
          path="/reports"
          element={<ProtectedRoute><Reports /></ProtectedRoute>}
        />

        <Route
          path="/settings"
          element={<ProtectedRoute><Settings /></ProtectedRoute>}
        />

        <Route
          path="/notifications"
          element={<ProtectedRoute><Notifications /></ProtectedRoute>}
        />

        <Route
          path="*"
          element={<Navigate to={user ? '/dashboard' : '/'} replace />}
        />
      </Routes>
    </Suspense>
  );
}
