import { lazy, Suspense } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { LoginPage } from '@/features/auth';
import { useAuth } from '@/features/auth/context/AuthContext';
import AppLayout from '@/app/layouts/AppLayout';

const VerifyEmailPage = lazy(async () => import('@/features/auth/pages/VerifyEmailPage').then((module) => ({ default: module.VerifyEmailPage })));
const ResetPasswordPage = lazy(async () => import('@/features/auth/pages/ResetPasswordPage').then((module) => ({ default: module.ResetPasswordPage })));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const TaskListPage = lazy(() => import('@/features/tasks/pages/TaskListPage'));
const TaskEditorPage = lazy(() => import('@/features/tasks/pages/TaskEditorPage'));
const ActivityLogPage = lazy(() => import('@/features/activity/pages/ActivityLogPage').then((module) => ({ default: module.ActivityLogPage })));
const TeamPage = lazy(() => import('@/features/teams/pages/TeamPage'));
const KanbanPage = lazy(() => import('@/features/kanban/pages/KanbanPage'));

function LoadingState() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-main text-secondary" role="status" aria-label="Loading">
      <LoaderCircle className="animate-spin" aria-hidden="true" />
    </main>
  );
}

function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <LoadingState />;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}

function App() {
  return (
    <Suspense fallback={<LoadingState />}>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/forgot-pass" element={<ResetPasswordPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/task" element={<TaskListPage />} />
            <Route path="/task/:id" element={<TaskEditorPage />} />
            <Route path="/log" element={<ActivityLogPage />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/kanban" element={<KanbanPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

export default App;

