import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCheck,
  Clock3,
  FileText,
  History,
  TriangleAlert,
  UsersRound,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { buttonVariants } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/context/AuthContext';
import { dashboardApi } from '@/features/dashboard/api/dashboardApi';
import type { DashboardActivity, DashboardData, DashboardTask } from '@/features/dashboard/types/dashboard.types';
import { getApiErrorMessage } from '@/lib/apiClient';

const STATUS_STYLES: Record<string, string> = {
  Pending: 'border-border bg-muted text-muted-foreground',
  'In Progress': 'border-brand/20 bg-brand/10 text-brand',
  Complete: 'border-success/20 bg-success/10 text-success',
};

const STATS = [
  { label: 'Total tasks', key: 'totalTask' as const, icon: FileText },
  { label: 'In progress', key: 'inProgress' as const, icon: Clock3 },
  { label: 'Completed', key: 'completed' as const, icon: CheckCheck },
  { label: 'Shared with you', key: 'shared' as const, icon: UsersRound },
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function DashboardStat({ icon: Icon, label, value, isLoading }: {
  icon: typeof FileText;
  label: string;
  value: number;
  isLoading: boolean;
}) {
  return (
    <Link to="/tasks" className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-main">
    <Card size="sm" className="h-full border-border bg-card shadow-sm transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md">
      <CardHeader className="grid-cols-[1fr_auto] items-center gap-3">
        <CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle>
        <CardAction><span className="flex size-9 items-center justify-center rounded-xl bg-brand/10 text-brand"><Icon aria-hidden="true" className="size-4" /></span></CardAction>
      </CardHeader>
      <CardContent>{isLoading ? <Skeleton className="h-8 w-12" /> : <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">{value}</p>}</CardContent>
    </Card>
    </Link>
  );
}

function SectionHeading({ title, description, to, linkLabel }: { title: string; description: string; to: string; linkLabel: string }) {
  return (
    <CardHeader className="grid-cols-[1fr_auto] gap-3">
      <div className="space-y-1"><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></div>
      <CardAction><Link to={to} className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'text-brand hover:text-brand' })}>{linkLabel}<ArrowRight aria-hidden="true" /></Link></CardAction>
    </CardHeader>
  );
}

function getActivityText(item: DashboardActivity, currentUserId?: string) {
  const actorId = typeof item.actorId === 'string' ? item.actorId : item.actorId._id;
  const actorName = typeof item.actorId === 'string' ? 'Someone' : item.actorId.username;
  return actorId === currentUserId ? `You ${item.text}` : `${actorName || 'Someone'} ${item.text}`;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [tasks, setTasks] = useState<DashboardTask[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    void dashboardApi.get(controller.signal).then((response) => {
      if (!isActive) return;
      setDashboard(response.dashboardData);
      setTasks(response.taskData ?? []);
    }).catch((requestError: unknown) => {
      if (isActive) setError(getApiErrorMessage(requestError, 'Failed to load dashboard.'));
    }).finally(() => {
      if (isActive) setIsLoading(false);
    });
    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  const stats = dashboard?.stats;
  const recentTasks = tasks.slice(0, 5);
  const recentActivity = dashboard?.recentActivity ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 sm:space-y-8">
      <Card className="relative overflow-hidden border-border bg-gradient-to-br from-brand/10 via-card to-card shadow-none">
        <CardContent className="flex flex-col gap-6 px-6 py-6 md:flex-row md:items-end md:justify-between md:px-7">
          <div className="max-w-2xl">
            <Badge variant="outline" className="mb-4 border-brand/20 bg-brand/10 text-brand">Your workspace</Badge>
            <p className="text-sm text-muted-foreground">{getGreeting()}{user?.username ? `, ${user.username}` : ''} · {new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">Make space for focused work.</h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">Keep your tasks moving and stay in sync with everything happening across your workspace.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/task" className={buttonVariants({ size: 'lg', className: '!bg-brand !text-main hover:!bg-brand/90' })}><FileText aria-hidden="true" />Open tasks</Link>
            <Link to="/kanban" className={buttonVariants({ variant: 'outline', size: 'lg' })}>View board<ArrowRight aria-hidden="true" /></Link>
          </div>
        </CardContent>
      </Card>

      {error && <div role="alert" className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"><TriangleAlert aria-hidden="true" className="size-4 shrink-0" /><p>{error}</p></div>}

      <section aria-label="Task overview" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {STATS.map(({ icon, key, label }) => <DashboardStat key={key} icon={icon} label={label} value={stats?.[key] ?? 0} isLoading={isLoading} />)}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_0.9fr] lg:gap-6">
        <Card className="border-border bg-card shadow-none">
          <SectionHeading title="Recent tasks" description="Your latest work, all in one place." to="/task" linkLabel="View all" />
          <CardContent className="min-h-64 pb-5">
            {isLoading ? <div className="space-y-3">{Array.from({ length: 4 }, (_, index) => <div key={index} className="flex items-center justify-between gap-4 rounded-lg border border-border/70 px-4 py-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-20 shrink-0" /></div>)}</div>
              : error ? <p className="py-12 text-center text-sm text-muted-foreground">Tasks are unavailable until the dashboard can be loaded.</p>
                : recentTasks.length ? <div className="divide-y divide-border/70">{recentTasks.map((task) => <Link key={task._id} to={`/task/${task._id}`} className="flex items-center justify-between gap-4 rounded-md px-2 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="flex min-w-0 items-center gap-3"><span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${task.status === 'Complete' ? 'bg-success' : task.status === 'In Progress' ? 'bg-brand' : 'bg-muted-foreground'}`} /><span className="truncate text-sm font-medium text-foreground">{task.title}</span></div><div className="flex shrink-0 items-center gap-3"><Badge variant="outline" className={STATUS_STYLES[task.status] ?? STATUS_STYLES.Pending}>{task.status || 'Pending'}</Badge><span className="hidden text-xs text-muted-foreground sm:block">{formatDate(task.created ?? task.createdAt)}</span></div></Link>)}</div>
                  : <div className="flex min-h-52 flex-col items-center justify-center px-4 text-center"><span className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground"><FileText aria-hidden="true" className="size-5" /></span><p className="font-medium text-foreground">No tasks yet</p><p className="mt-1 max-w-xs text-sm text-muted-foreground">Create a task to get your workspace moving.</p><Link to="/task" className={buttonVariants({ variant: 'link', className: 'mt-2 text-brand' })}>Go to tasks<ArrowRight aria-hidden="true" /></Link></div>}
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <SectionHeading title="Recent activity" description="The latest updates from your workspace." to="/log" linkLabel="View log" />
          <CardContent className="min-h-64 pb-5">
            {isLoading ? <div className="space-y-5">{Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-2"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-3 w-24" /></div>)}</div>
              : error ? <p className="py-12 text-center text-sm text-muted-foreground">Activity is unavailable until the dashboard can be loaded.</p>
                : recentActivity.length ? <div className="space-y-5">{recentActivity.map((item) => <div key={item._id} className="flex gap-3"><span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><History aria-hidden="true" className="size-4" /></span><div className="min-w-0"><p className="text-sm leading-relaxed text-foreground">{getActivityText(item, user?._id)}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(item.createdAt)}</p></div></div>)}</div>
                  : <div className="flex min-h-52 flex-col items-center justify-center px-4 text-center"><span className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground"><History aria-hidden="true" className="size-5" /></span><p className="font-medium text-foreground">Nothing to show yet</p><p className="mt-1 max-w-xs text-sm text-muted-foreground">Updates will appear here as you work.</p></div>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
