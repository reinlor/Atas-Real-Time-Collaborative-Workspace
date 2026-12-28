import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/features/auth/context/AuthContext';
import NotificationBell from '@/features/notifications/components/NotificationBell';

interface HeaderProps {
  notificationSlot?: ReactNode;
}

const PAGE_TITLES: ReadonlyArray<{ match: (path: string) => boolean; title: string }> = [
  { match: (path) => path === '/dashboard', title: 'Dashboard' },
  { match: (path) => path.startsWith('/task'), title: 'Tasks' },
  { match: (path) => path === '/kanban', title: 'Kanban Board' },
  { match: (path) => path.startsWith('/kanban-test'), title: 'Kanban Board (Test)' },
  { match: (path) => path === '/log', title: 'Log' },
  { match: (path) => path === '/team', title: 'Team' },
];

function getInitials(username = ''): string {
  const words = username.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return username.replace(/\s/g, '').slice(0, 2).toUpperCase() || '?';
}

export default function Header({ notificationSlot }: HeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const title = PAGE_TITLES.find(({ match }) => match(location.pathname))?.title ?? 'atas';

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/');
    }
  };

  return (
    <header className="flex items-center justify-between border-b border-divider bg-main px-4 py-3 sm:px-6 sm:py-4">
      <h1 className="text-lg font-semibold text-primary">{title}</h1>
      <div className="flex items-center gap-4">
        {notificationSlot ?? <NotificationBell />}
        <button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} className="flex h-9 w-9 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-input hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
        </button>
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setIsProfileOpen((open) => !open)}
            aria-label={`Open profile menu${user?.username ? ` for ${user.username}` : ''}`}
            aria-expanded={isProfileOpen}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-brand/40 bg-brand/20 text-xs font-medium text-brand transition-colors hover:bg-brand/30"
          >
            {getInitials(user?.username)}
          </button>
          {isProfileOpen && (
            <div className="absolute right-0 top-full z-50 mt-2 w-36 rounded-lg border border-divider bg-input p-1 shadow-xl">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-secondary transition-colors hover:bg-main hover:text-primary"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
