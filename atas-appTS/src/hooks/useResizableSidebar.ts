import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

const DEFAULT_WIDTH = 240;
const MIN_WIDTH = 200;
const MAX_WIDTH = 360;
const WIDTH_KEY = "atas-sidebar-width";
const COLLAPSED_KEY = "atas-sidebar-collapsed";

function readWidth(): number {
  try {
    const value = Number(window.localStorage.getItem(WIDTH_KEY));
    return Number.isFinite(value) && value >= MIN_WIDTH && value <= MAX_WIDTH
      ? value
      : DEFAULT_WIDTH;
  } catch {
    return DEFAULT_WIDTH;
  }
}

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

export function useResizableSidebar() {
  const [width, setWidth] = useState(readWidth);
  const [isCollapsed, setIsCollapsed] = useState(readCollapsed);
  const [isResizing, setIsResizing] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
  } | null>(null);
  const bodyStyleRef = useRef<{ userSelect: string; cursor: string } | null>(
    null,
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(WIDTH_KEY, String(width));
    } catch {
      /* Storage may be unavailable. */
    }
  }, [width]);
  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSED_KEY, String(isCollapsed));
    } catch {
      /* Storage may be unavailable. */
    }
  }, [isCollapsed]);

  const resetBodyStyle = useCallback(() => {
    if (!bodyStyleRef.current) return;
    document.body.style.userSelect = bodyStyleRef.current.userSelect;
    document.body.style.cursor = bodyStyleRef.current.cursor;
    bodyStyleRef.current = null;
  }, []);

  const stopDragging = useCallback(() => {
    dragRef.current = null;
    setIsResizing(false);
    resetBodyStyle();
  }, [resetBodyStyle]);

  useEffect(() => {
    const onMove = (event: globalThis.PointerEvent) => {
      if (!dragRef.current) return;
      setWidth(
        Math.min(
          MAX_WIDTH,
          Math.max(
            MIN_WIDTH,
            dragRef.current.startWidth + event.clientX - dragRef.current.startX,
          ),
        ),
      );
    };
    const onUp = () => {
      if (dragRef.current) stopDragging();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      stopDragging();
    };
  }, [stopDragging]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: isCollapsed ? MIN_WIDTH : width,
    };
    if (isCollapsed) setIsCollapsed(false);
    bodyStyleRef.current = {
      userSelect: document.body.style.userSelect,
      cursor: document.body.style.cursor,
    };
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
    setIsResizing(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.shiftKey ? 32 : 16;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setIsCollapsed(false);
      setWidth((current) =>
        Math.min(
          MAX_WIDTH,
          Math.max(
            MIN_WIDTH,
            current + (event.key === "ArrowRight" ? step : -step),
          ),
        ),
      );
    } else if (event.key === "Home") {
      event.preventDefault();
      if (!isCollapsed) setIsCollapsed(true);
      else {
        setIsCollapsed(false);
        setWidth(MIN_WIDTH);
      }
    } else if (event.key === "End") {
      event.preventDefault();
      setIsCollapsed(false);
      setWidth(MAX_WIDTH);
    }
  };

  const handleProps = {
    role: "separator" as const,
    "aria-orientation": "vertical" as const,
    "aria-label": "Resize sidebar",
    "aria-valuemin": MIN_WIDTH,
    "aria-valuemax": MAX_WIDTH,
    "aria-valuenow": width,
    tabIndex: 0,
    onPointerDown,
    onKeyDown,
    onDoubleClick: () => {
      setIsCollapsed(false);
      setWidth(DEFAULT_WIDTH);
    },
  };

  return {
    width,
    isCollapsed,
    isResizing,
    handleProps,
    toggleCollapsed: () => setIsCollapsed((collapsed) => !collapsed),
    resetWidth: () => setWidth(DEFAULT_WIDTH),
  };
}
