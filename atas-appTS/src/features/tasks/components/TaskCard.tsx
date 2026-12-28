import { memo, useCallback } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/Card';
import { useAuth } from '@/features/auth/context/AuthContext';
import { getTaskSnippet } from '@/features/tasks/utils/taskText';
import type { Task } from '@/features/tasks/types/task.types';

const STATUS_STYLES: Record<Task['status'], string> = {
  Pending: 'border-divider bg-input text-secondary',
  'In Progress': 'border-brand/30 bg-brand/10 text-brand',
  Complete: 'border-secondary/30 bg-secondary/10 text-secondary',
};

interface TaskCardProps {
  task: Task;
  onOpen: (taskId: string) => void;
}

function TaskCardComponent({ task, onOpen }: TaskCardProps) {
  const handleOpen = useCallback(() => onOpen(task._id), [onOpen, task._id]);
  const { user } = useAuth();
  const isShared = Boolean(user && task.createdBy !== user._id);
  const editedAt = task.updatedAt;
  const dateValue = editedAt || task.createdAt;
  const date = dateValue ? new Date(dateValue) : null;
  const dateLabel = date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : null;

  return (
    <button
      type="button"
      onClick={handleOpen}
      aria-label={`Open task: ${task.title}`}
      className="h-full min-w-0 cursor-pointer rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-main"
    >
      <Card className="flex h-full min-w-0 flex-col border border-divider bg-input py-0 transition-[border-color,box-shadow] hover:border-brand/50 hover:shadow-md">
        <CardHeader className="flex-row items-start justify-between gap-2 px-4 pt-4">
          <CardTitle className="min-w-0 break-words line-clamp-2 text-sm font-medium">{task.title}</CardTitle>
          {isShared && <Badge className="h-5 border-brand/30 bg-brand/10 px-1.5 text-[10px] text-brand">Shared</Badge>}
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-hidden px-4">
          <p className="break-words line-clamp-3 text-sm text-secondary">{getTaskSnippet(task.content ?? '') || 'No content yet.'}</p>
        </CardContent>
        <CardFooter className="mt-auto shrink-0 justify-between gap-3 border-t border-divider bg-transparent px-4 pb-4 pt-3">
          <Badge variant="outline" className={`shrink-0 ${STATUS_STYLES[task.status]}`}>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${task.status === 'Pending' ? 'bg-accent-color' : task.status === 'In Progress' ? 'bg-brand' : 'bg-secondary'}`} />
            {task.status}
          </Badge>
          {dateLabel && <span className="shrink-0 whitespace-nowrap tabular-nums text-[11px] text-secondary">{editedAt ? 'Edited' : 'Created'} {dateLabel}</span>}
        </CardFooter>
      </Card>
    </button>
  );
}

export const TaskCard = memo(TaskCardComponent);
