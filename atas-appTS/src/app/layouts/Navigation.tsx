import { useLocation, useNavigate } from 'react-router-dom';
import { Clock, FileText, Kanban, LayoutDashboard, LogOut, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';

interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Board', path: '/kanban', icon: Kanban },
  { label: 'Notes', path: '/task', icon: FileText },
  { label: 'Log', path: '/log', icon: Clock },
  { label: 'Team', path: '/team', icon: Users },
];

export default function Navigation() {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/');
    }
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 flex h-16 shrink-0 flex-row border-t border-divider bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:flex-col lg:border-r lg:border-t-0">
      <div className="hidden items-center gap-2 px-5 py-5 font-mono text-sm text-brand lg:flex">
        <span aria-hidden="true"><LayoutDashboard className="h-4 w-4" /></span>
        <span className="font-medium tracking-tight text-primary">atas</span>
      </div>
      <ul className="flex flex-1 items-stretch justify-around px-1 lg:mt-2 lg:block lg:space-y-1 lg:px-3">
        {NAV_ITEMS.map(({ label, path, icon: Icon }) => {
          const isActive = location.pathname === path;
          return (
            <li key={path}>
              <button
                type="button"
                onClick={() => navigate(path)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-full w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-[10px] transition-colors lg:h-auto lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-2.5 lg:text-sm ${isActive ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground' : 'text-secondary hover:bg-input hover:text-primary'}`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                {label}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="hidden border-t border-divider p-3 lg:block">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-secondary transition-colors hover:bg-input hover:text-primary"
        >
          <LogOut className="h-4.5 w-4.5" />
          Log out
        </button>
      </div>
    </nav>
  );
}
