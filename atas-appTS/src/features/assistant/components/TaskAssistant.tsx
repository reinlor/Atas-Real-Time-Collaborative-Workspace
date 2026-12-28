import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ChangeEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { diffLines, type Change } from "diff";
import { Send, Sparkles, X } from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/Button";
import { useTaskEditor } from "@/features/tasks/context/TaskEditorContext";
import { taskApi } from "@/features/tasks/api/taskApi";
import { assistantApi } from "@/features/assistant/api/assistantApi";
import { getApiErrorMessage } from "@/lib/apiClient";

type TextMessage = {
  id: string;
  role: "user" | "assistant";
  type: "text";
  text: string;
};
type Suggestion = { title: string; content: string };
type SuggestionMessage = {
  id: string;
  role: "assistant";
  type: "task-suggestion";
  suggestion: Suggestion;
};
type DiffMessage = {
  id: string;
  role: "assistant";
  type: "task-diff";
  taskId: string;
  oldContent: string;
  newContent: string;
  dismissed: boolean;
};
type Message = TextMessage | SuggestionMessage | DiffMessage;

function stripCodeFence(text: string): string {
  return text
    .replace(/^```(?:markdown)?\n?/, "")
    .replace(/```\s*$/, "")
    .trim();
}

function deriveTitleFromMarkdown(markdown: string): string {
  const firstLine = markdown.split("\n").find((line) => line.trim().length > 0);
  return firstLine?.replace(/^#+\s*/, "").trim() ?? "";
}

function TypingIndicator() {
  return (
    <div
      className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-sm border border-divider bg-[#161616] px-3 py-2.5"
      aria-label="Assistant is thinking"
    >
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand [animation-delay:-0.3s]" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand [animation-delay:-0.15s]" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand" />
    </div>
  );
}

function DiffView({ parts }: { parts: readonly Change[] }) {
  return (
    <div className="max-h-48 overflow-y-auto rounded-lg border border-divider bg-main p-3 font-mono text-xs leading-relaxed">
      {parts.flatMap((part, index) =>
        part.value
          .split("\n")
          .filter(
            (line, lineIndex, lines) =>
              !(lineIndex === lines.length - 1 && line === ""),
          )
          .map((line, lineIndex) => {
            const tone = part.added
              ? "added"
              : part.removed
                ? "removed"
                : "same";
            return (
              <div
                key={`${index}-${lineIndex}`}
                className={
                  tone === "added"
                    ? "bg-success/10 text-success"
                    : tone === "removed"
                      ? "bg-danger/10 text-danger line-through decoration-danger/50"
                      : "text-secondary"
                }
              >
                <span className="mr-2 select-none text-brand">
                  {tone === "added" ? "+" : tone === "removed" ? "-" : " "}
                </span>
                {line || "\u00a0"}
              </div>
            );
          }),
      )}
    </div>
  );
}

function ChatBubble({
  message,
  parts,
  onUseSuggestion,
  onApplyDiff,
  onDiscardDiff,
}: {
  message: Message;
  parts?: readonly Change[];
  onUseSuggestion: (suggestion: Suggestion) => void;
  onApplyDiff: (message: DiffMessage) => void;
  onDiscardDiff: (id: string) => void;
}) {
  if (message.type === "task-suggestion")
    return (
      <div className="flex max-w-[90%] flex-col gap-2 rounded-2xl rounded-bl-sm border border-divider bg-[#161616] p-3">
        <p className="text-sm text-secondary">
          Here&apos;s what I put together:
        </p>
        <div className="rounded-lg border border-divider bg-input p-3">
          <p className="truncate text-sm font-medium text-primary">
            {message.suggestion.title}
          </p>
          <p className="mt-1 line-clamp-3 text-xs text-secondary">
            {message.suggestion.content}
          </p>
        </div>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="self-start px-0"
          onClick={() => onUseSuggestion(message.suggestion)}
        >
          Use this task →
        </Button>
      </div>
    );
  if (message.type === "task-diff") {
    if (message.dismissed)
      return (
        <div className="max-w-[90%] rounded-2xl rounded-bl-sm border border-divider bg-[#161616] px-3 py-2.5 text-sm italic text-secondary">
          Change discarded.
        </div>
      );
    return (
      <div className="flex max-w-[95%] flex-col gap-2 rounded-2xl rounded-bl-sm border border-divider bg-[#161616] p-3">
        <p className="text-sm text-secondary">Here&apos;s what would change:</p>
        <DiffView parts={parts ?? []} />
        <div className="mt-1 flex gap-3">
          <Button
            type="button"
            variant="link"
            size="sm"
            className="px-0"
            onClick={() => onApplyDiff(message)}
          >
            Apply changes
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="px-0 text-secondary"
            onClick={() => onDiscardDiff(message.id)}
          >
            Discard
          </Button>
        </div>
      </div>
    );
  }
  const isUser = message.role === "user";
  return (
    <div
      className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${isUser ? "ml-auto rounded-br-sm bg-brand text-main" : "rounded-bl-sm border border-divider bg-[#161616] text-primary"}`}
    >
      {message.text}
    </div>
  );
}

export default function TaskAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const navigate = useNavigate();
  const { getActiveTask, applyActiveContent } = useTaskEditor();

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([
        {
          id: "greeting",
          role: "assistant",
          type: "text",
          text: getActiveTask()
            ? "I can help add to or rewrite this task. Tell me what to change, and I'll show you what's different before anything's applied."
            : "Hi! Tell me what you need to get done, in plain language — I'll turn it into a markdown task for you.",
        },
      ]);
    }
  }, [open, messages.length, getActiveTask]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);
  useEffect(() => {
    if (!open || !textareaRef.current) return;
    const timer = window.setTimeout(() => {
      if (textareaRef.current)
        textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }, 150);
    return () => window.clearTimeout(timer);
  }, [open]);

  const messagesWithDiffs = useMemo(
    () =>
      messages.map((message) =>
        message.type === "task-diff"
          ? {
              message,
              parts: diffLines(message.oldContent, message.newContent),
            }
          : { message, parts: undefined },
      ),
    [messages],
  );

  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      const textarea = event.currentTarget;
      setInput(textarea.value);
      textarea.style.height = "auto";
      textarea.style.overflowY = "hidden";
      textarea.style.height = `${textarea.scrollHeight}px`;
      if (textarea.scrollHeight - 2 > textarea.clientHeight)
        textarea.style.overflowY = "auto";
    },
    [],
  );

  const handleSend = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const text = input.trim();
      if (!text || isThinking) return;
      setMessages((previous) => [
        ...previous,
        { id: crypto.randomUUID(), role: "user", type: "text", text },
      ]);
      setInput("");
      setIsThinking(true);
      const active = getActiveTask();
      try {
        const prompt = active
          ? active.content.trim()
            ? `Current task content:\n\n${active.content}\n\n---\n\nRequested change: "${text}"\n\nReturn the FULL updated markdown content, incorporating this change. Keep everything that should stay the same, and only change what's needed.`
            : `Requested content: "${text}"\n\nReturn markdown content for this task based on the request.`
          : text;
        const newMarkdown = stripCodeFence(
          (await assistantApi.generate({ prompt })).markdown,
        );
        if (active)
          setMessages((previous) => [
            ...previous,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              type: "task-diff",
              taskId: active.taskId,
              oldContent: active.content || "",
              newContent: newMarkdown,
              dismissed: false,
            },
          ]);
        else {
          const title =
            deriveTitleFromMarkdown(newMarkdown) ||
            (text.length > 60 ? `${text.slice(0, 57)}…` : text);
          setMessages((previous) => [
            ...previous,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              type: "task-suggestion",
              suggestion: { title, content: newMarkdown },
            },
          ]);
        }
      } catch (error: unknown) {
        setMessages((previous) => [
          ...previous,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            type: "text",
            text: getApiErrorMessage(
              error,
              "Sorry, I couldn't generate that — try again?",
            ),
          },
        ]);
      } finally {
        setIsThinking(false);
      }
    },
    [getActiveTask, input, isThinking],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
      }
    },
    [],
  );
  const handleUseSuggestion = useCallback(
    async (suggestion: Suggestion) => {
      try {
        const task = await taskApi.create({
          title: suggestion.title,
          content: suggestion.content,
          status: "Pending",
        });
        setOpen(false);
        navigate(`/task/${task._id}`);
      } catch (error: unknown) {
        toast.error(getApiErrorMessage(error, "Could not create the task."));
      }
    },
    [navigate],
  );
  const handleApplyDiff = useCallback(
    (message: DiffMessage) => {
      const active = getActiveTask();
      if (active?.taskId === message.taskId) {
        applyActiveContent(message.newContent);
        toast.success("Applied to the editor — hit Save to keep it.");
        setOpen(false);
      } else
        toast.error(
          "That task isn't open anymore — reopen it to apply this change.",
        );
    },
    [applyActiveContent, getActiveTask],
  );
  const handleDiscardDiff = useCallback((messageId: string) => {
    setMessages((previous) =>
      previous.map((message) =>
        message.id === messageId && message.type === "task-diff"
          ? { ...message, dismissed: true }
          : message,
      ),
    );
  }, []);

  return (
    <aside className="fixed bottom-20 right-3 z-40 flex flex-col items-end sm:bottom-12 sm:right-6">
      <div
        className={`mb-3 flex max-h-[70vh] max-w-[calc(100vw-3rem)] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-divider bg-input shadow-2xl shadow-black/40 transition-all duration-150 ${open ? "pointer-events-auto h-[min(30rem,calc(100vh-6rem))] w-[calc(100vw-1.5rem)] opacity-100 scale-100 sm:h-120 sm:w-90" : "pointer-events-none h-2 w-2 scale-95 opacity-0"}`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-divider bg-[#161616] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-brand/30 bg-brand/15">
              <Sparkles className="h-3.5 w-3.5 text-brand" />
            </span>
            <div>
              <p className="text-sm font-medium leading-none text-primary">
                Task Assistant
              </p>
              <p className="mt-0.5 text-[11px] text-secondary">
                Describe it, I&apos;ll write it
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Close assistant"
            className="text-secondary"
            onClick={() => setOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {messagesWithDiffs.map(({ message, parts }) => (
            <ChatBubble
              key={message.id}
              message={message}
              parts={parts}
              onUseSuggestion={handleUseSuggestion}
              onApplyDiff={handleApplyDiff}
              onDiscardDiff={handleDiscardDiff}
            />
          ))}
          {isThinking && <TypingIndicator />}
          <div ref={bottomRef} />
        </div>
        <form
          onSubmit={(event) => void handleSend(event)}
          className="flex shrink-0 items-end gap-2 border-t border-divider p-3"
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="e.g. Prep slides for Friday's demo"
            className="max-h-24 flex-1 resize-none overflow-y-hidden rounded-lg border border-divider bg-main px-3 py-2 text-sm text-primary outline-none placeholder:text-secondary/70 focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Send"
            disabled={!input.trim() || isThinking}
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
      <Button
        type="button"
        size="icon-lg"
        aria-label={open ? "Close task assistant" : "Open task assistant"}
        className={`h-14 w-14 rounded-full shadow-lg shadow-black/40 ${!open ? "opacity-30 transition-opacity duration-300 ease-in-out hover:opacity-100" : ""}`}
        onClick={() => setOpen((previous) => !previous)}
      >
        {open ? <X className="h-5 w-5" /> : <Sparkles className="h-6 w-6" />}
      </Button>
    </aside>
  );
}
