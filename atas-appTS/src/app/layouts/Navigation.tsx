import { useLocation, useNavigate } from 'react-router-dom';
import type { CSSProperties } from 'react';
import { Clock, FileText, Kanban, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import type { useResizableSidebar } from '@/hooks/useResizableSidebar';

interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Board', path: '/kanban', icon: Kanban },
  { label: 'Tasks', path: '/task', icon: FileText },
  { label: 'Log', path: '/log', icon: Clock },
  { label: 'Team', path: '/team', icon: Users },
];

type NavigationProps = ReturnType<typeof useResizableSidebar>;

export default function Navigation({ width, isCollapsed, isResizing, handleProps, toggleCollapsed }: NavigationProps) {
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
    <nav style={{ '--sidebar-width': `${isCollapsed ? 68 : width}px` } as CSSProperties} className={`fixed bottom-0 left-0 right-0 z-30 flex h-16 w-full shrink-0 flex-row border-t border-divider bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:h-screen lg:w-[var(--sidebar-width)] lg:flex-col lg:border-r lg:border-t-0 ${isResizing ? '' : 'lg:transition-[width] lg:duration-200'}`}>
      <div className={`hidden items-center py-5 font-mono text-sm text-brand lg:flex ${isCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-5'}`}>
        <div className={`flex items-center ${isCollapsed ? '' : 'gap-2'}`}>
        <span aria-hidden="true"><LayoutDashboard className="h-4 w-4" /></span>
        {!isCollapsed && <span className="font-medium tracking-tight text-primary">atas</span>}
        </div>
        <button type="button" onClick={toggleCollapsed} aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-input hover:text-primary ${isCollapsed ? 'absolute right-1 top-1' : ''}`}>
          {isCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>
      <ul className={`flex flex-1 items-stretch justify-around px-1 lg:mt-2 lg:block lg:space-y-1 ${isCollapsed ? 'lg:px-2' : 'lg:px-3'}`}>
        {NAV_ITEMS.map(({ label, path, icon: Icon }) => {
          const isActive = location.pathname === path;
          return (
            <li key={path}>
              <button
                type="button"
                onClick={() => navigate(path)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={isCollapsed ? label : undefined}
                title={isCollapsed ? label : undefined}
                className={`flex h-full w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-[10px] transition-colors lg:h-auto lg:py-2.5 lg:text-sm ${isCollapsed ? 'lg:justify-center lg:px-2' : 'lg:flex-row lg:justify-start lg:gap-3 lg:px-3'} ${isActive ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground' : 'text-secondary hover:bg-input hover:text-primary'}`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className={isCollapsed ? 'lg:hidden' : ''}>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className={`hidden border-t border-divider lg:block ${isCollapsed ? 'p-2' : 'p-3'}`}>
        <button
          type="button"
          onClick={handleLogout}
          aria-label={isCollapsed ? 'Log out' : undefined}
          title={isCollapsed ? 'Log out' : undefined}
          className={`flex w-full cursor-pointer items-center rounded-lg py-2.5 text-sm text-secondary transition-colors hover:bg-input hover:text-primary ${isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'}`}
        >
          <LogOut className="h-4.5 w-4.5" />
          {!isCollapsed && 'Log out'}
        </button>
      </div>
      <div {...handleProps} className={`absolute right-[-5px] top-0 z-40 hidden h-full w-2 touch-none cursor-col-resize items-center justify-center outline-none lg:flex ${isResizing ? 'bg-brand/20' : 'hover:bg-brand/15'} focus-visible:bg-brand/20`}>
        <span className={`h-full w-px transition-colors ${isResizing ? 'bg-brand/70' : 'bg-transparent hover:bg-brand/50'}`} />
      </div>
    </nav>
  );
}
