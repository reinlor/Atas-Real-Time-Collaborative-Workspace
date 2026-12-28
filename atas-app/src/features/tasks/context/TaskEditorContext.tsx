import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

export interface TaskSnapshot {
  taskId: string;
  title: string;
  content: string;
  status: string;
}
interface ActiveTask {
  getSnapshot: () => TaskSnapshot;
  applyContent: (content: string) => void;
}
interface TaskEditorContextValue {
  registerActiveTask: (task: ActiveTask) => void;
  clearActiveTask: () => void;
  getActiveTask: () => TaskSnapshot | null;
  applyActiveContent: (content: string) => void;
}
const TaskEditorContext = createContext<TaskEditorContextValue | null>(null);

export function TaskEditorProvider({ children }: { children: ReactNode }) {
  const activeTaskRef = useRef<ActiveTask | null>(null);
  const registerActiveTask = useCallback((task: ActiveTask) => {
    activeTaskRef.current = task;
  }, []);
  const clearActiveTask = useCallback(() => {
    activeTaskRef.current = null;
  }, []);
  const getActiveTask = useCallback(
    () => activeTaskRef.current?.getSnapshot() ?? null,
    [],
  );
  const applyActiveContent = useCallback(
    (content: string) => activeTaskRef.current?.applyContent(content),
    [],
  );
  const value = useMemo(
    () => ({
      registerActiveTask,
      clearActiveTask,
      getActiveTask,
      applyActiveContent,
    }),
    [registerActiveTask, clearActiveTask, getActiveTask, applyActiveContent],
  );
  return (
    <TaskEditorContext.Provider value={value}>
      {children}
    </TaskEditorContext.Provider>
  );
}
export function useTaskEditor() {
  const context = useContext(TaskEditorContext);
  if (!context)
    throw new Error("useTaskEditor must be used within a TaskEditorProvider");
  return context;
}
