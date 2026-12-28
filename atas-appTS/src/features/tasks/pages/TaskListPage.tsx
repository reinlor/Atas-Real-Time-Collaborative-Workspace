import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, SquareCheck, TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/context/AuthContext';
import { taskApi } from '@/features/tasks/api/taskApi';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import type { Task, TaskListQuery } from '@/features/tasks/types/task.types';
import { getApiErrorMessage } from '@/lib/apiClient';

const selectClassName = 'rounded-lg border border-divider bg-input px-3 py-2 text-sm text-primary outline-none focus:border-brand';

export default function TaskListPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<TaskListQuery['status']>('all');
  const [sort, setSort] = useState<NonNullable<TaskListQuery['sort']>>('latest');
  const [scope, setScope] = useState<NonNullable<TaskListQuery['scope']>>('all');
  const [search, setSearch] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;
    setIsLoading(true);
    setError('');

    void taskApi.list({ status, sort, scope }, controller.signal)
      .then((response) => {
        if (!isActive) return;
        setTasks(Array.isArray(response) ? response : response.tasks ?? []);
      })
      .catch((requestError: unknown) => {
        if (!isActive || controller.signal.aborted) return;
        setError(getApiErrorMessage(requestError, 'Failed to load tasks.'));
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [scope, sort, status]);

  const visibleTasks = useMemo(() => {
    const currentUserId = user?._id;
    return tasks
      .filter((task) => {
        if (status !== 'all' && task.status.toLowerCase() !== status) return false;
        const isShared = Boolean(currentUserId && task.createdBy !== currentUserId);
        if (scope === 'shared' && !isShared) return false;
        if (scope === 'local' && isShared) return false;
        const query = search.trim().toLocaleLowerCase();
        if (query && !`${task.title} ${task.content ?? ''}`.toLocaleLowerCase().includes(query)) return false;
        return true;
      })
      .sort((a, b) => {
        const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return sort === 'oldest' ? aTime - bTime : bTime - aTime;
      });
  }, [scope, sort, status, tasks, user?._id, search]);

  const handleOpenTask = useCallback((taskId: string) => {
    navigate(`/task/${taskId}`);
  }, [navigate]);

  const handleCreateTask = useCallback(async () => {
    setIsCreating(true);
    setError('');
    try {
      const task = await taskApi.create({ title: 'Untitled task', status: 'Pending', content: '' });
      navigate(`/task/${task._id}?new=true`);
    } catch (requestError: unknown) {
      setError(getApiErrorMessage(requestError, 'Could not create task.'));
      setIsCreating(false);
    }
  }, [navigate]);

  return (
    <section className="mx-auto w-full max-w-7xl">
      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-divider bg-input p-3">
        <p className="mr-auto px-1 text-sm text-secondary">{visibleTasks.length} task{visibleTasks.length !== 1 ? 's' : ''}</p>
        <label className="relative min-w-48 flex-1 sm:flex-none">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
          <input aria-label="Search tasks" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks" className="w-full rounded-lg border border-divider bg-main py-2 pl-9 pr-9 text-sm text-primary outline-none placeholder:text-secondary focus-visible:ring-2 focus-visible:ring-brand" />
          {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-secondary hover:text-primary"><X className="size-4" /></button>}
        </label>
        <select value={status} onChange={(event) => setStatus(event.target.value as TaskListQuery['status'])} aria-label="Filter tasks by status" className={selectClassName}>
          <option value="all">All status</option><option value="pending">Pending</option><option value="in progress">In progress</option><option value="complete">Completed</option>
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value as NonNullable<TaskListQuery['sort']>)} aria-label="Sort tasks" className={selectClassName}><option value="latest">Latest</option><option value="oldest">Oldest</option></select>
        <select value={scope} onChange={(event) => setScope(event.target.value as NonNullable<TaskListQuery['scope']>)} aria-label="Filter task scope" className={selectClassName}><option value="all">All tasks</option><option value="local">Local tasks</option><option value="shared">Shared tasks</option></select>
        <Button onClick={handleCreateTask} isLoading={isCreating} loadingText="Creating...">
          <Plus aria-hidden="true" /> New task
        </Button>
      </div>


      {error && <div role="alert" className="mb-5 flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"><TriangleAlert aria-hidden="true" className="size-4 shrink-0" />{error}</div>}

      {isLoading ? (
        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading tasks">
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-40 rounded-xl" />)}
        </div>
      ) : error ? null : visibleTasks.length === 0 ? (
        <div className="mx-auto flex max-w-sm flex-col items-center justify-center py-24 text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-full border border-divider bg-input"><SquareCheck aria-hidden="true" className="size-5 text-accent-color" /></div>
          <h2 className="font-medium text-primary">{search || status !== 'all' || scope !== 'all' ? 'No matching tasks' : 'No tasks yet'}</h2>
          <p className="mb-5 mt-1 text-sm text-secondary">{search || status !== 'all' || scope !== 'all' ? 'Try another search or clear your filters.' : 'Create your first task and start writing in markdown.'}</p>
          {(search || status !== 'all' || scope !== 'all') && <Button variant="secondary" onClick={() => { setSearch(''); setStatus('all'); setScope('all'); }}>Clear filters</Button>}
          <Button onClick={handleCreateTask} isLoading={isCreating} loadingText="Creating..."><Plus aria-hidden="true" /> New task</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleTasks.map((task) => <TaskCard key={task._id} task={task} onOpen={handleOpenTask} />)}
        </div>
      )}
    </section>
  );
}
