import { lazy, Suspense } from 'react';
import { useLocation, Outlet } from 'react-router-dom';
import Footer from './Footer';
import Header from './Header';
import Navigation from './Navigation';
import { useResizableSidebar } from '@/hooks/useResizableSidebar';

const TaskAssistant = lazy(() => import('@/features/assistant/components/TaskAssistant'));

export default function AppLayout() {
  const { pathname } = useLocation();
  const sidebar = useResizableSidebar();

  return (
    <div className="flex h-screen bg-main">
      <Navigation {...sidebar} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6">
          <Outlet />
        </main>
        <Footer />
      </div>
      {
        pathname.startsWith('/task')
        &&
        <Suspense fallback={null}>
          <TaskAssistant />
        </Suspense>}
    </div>
  );
}
