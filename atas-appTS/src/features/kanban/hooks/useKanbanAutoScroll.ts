import { useCallback, useEffect, useRef } from "react";

const EDGE_SIZE = 72;
const MAX_SCROLL_PER_FRAME = 18;

export interface KanbanDragStartEvent {
  client?: {
    selection?: {
      x?: number;
    };
  };
}

export interface KanbanAutoScrollResult {
  containerRef: React.RefObject<HTMLDivElement | null>;
  onDragStart: (event?: KanbanDragStartEvent) => void;
  onDragEnd: () => void;
}

export function useKanbanAutoScroll(): KanbanAutoScrollResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const pointerXRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const removeListenersRef = useRef<(() => void) | null>(null);

  const removeListeners = useCallback((): void => {
    removeListenersRef.current?.();
    removeListenersRef.current = null;
  }, []);

  const stop = useCallback((): void => {
    isDraggingRef.current = false;
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    removeListeners();
  }, [removeListeners]);

  const tick = useCallback((): void => {
    const container = containerRef.current;
    const pointerX = pointerXRef.current;
    if (!isDraggingRef.current || !container || pointerX === null) {
      animationFrameRef.current = null;
      return;
    }

    const bounds = container.getBoundingClientRect();
    const edgeSize = Math.min(EDGE_SIZE, bounds.width / 3);
    let direction = 0;
    let edgeDistance = 0;

    if (pointerX < bounds.left + edgeSize) {
      direction = -1;
      edgeDistance = bounds.left + edgeSize - pointerX;
    } else if (pointerX > bounds.right - edgeSize) {
      direction = 1;
      edgeDistance = pointerX - (bounds.right - edgeSize);
    }

    if (direction !== 0) {
      const intensity = Math.min(edgeDistance / edgeSize, 1);
      const previousScrollLeft = container.scrollLeft;
      container.scrollLeft +=
        direction * Math.max(2, intensity * MAX_SCROLL_PER_FRAME);
      if (container.scrollLeft === previousScrollLeft) {
        animationFrameRef.current = null;
        return;
      }
      animationFrameRef.current = requestAnimationFrame(tick);
      return;
    }

    animationFrameRef.current = null;
  }, []);

  const schedule = useCallback((): void => {
    if (animationFrameRef.current === null) {
      animationFrameRef.current = requestAnimationFrame(tick);
    }
  }, [tick]);

  const start = useCallback(
    (event?: KanbanDragStartEvent): void => {
      isDraggingRef.current = true;
      const initialX = event?.client?.selection?.x;
      if (typeof initialX === "number") {
        pointerXRef.current = initialX;
      }

      if (!removeListenersRef.current) {
        const updatePointer = (clientX: number): void => {
          pointerXRef.current = clientX;
          if (isDraggingRef.current) schedule();
        };
        const onPointerMove = (moveEvent: PointerEvent): void =>
          updatePointer(moveEvent.clientX);
        const onMouseMove = (moveEvent: MouseEvent): void =>
          updatePointer(moveEvent.clientX);
        const onTouchMove = (moveEvent: TouchEvent): void => {
          const touch = moveEvent.touches[0] ?? moveEvent.changedTouches[0];
          if (touch) updatePointer(touch.clientX);
        };

        window.addEventListener("pointermove", onPointerMove, {
          capture: true,
          passive: true,
        });
        window.addEventListener("mousemove", onMouseMove, {
          capture: true,
          passive: true,
        });
        window.addEventListener("touchmove", onTouchMove, {
          capture: true,
          passive: true,
        });
        removeListenersRef.current = (): void => {
          window.removeEventListener("pointermove", onPointerMove, true);
          window.removeEventListener("mousemove", onMouseMove, true);
          window.removeEventListener("touchmove", onTouchMove, true);
        };
      }
      schedule();
    },
    [schedule],
  );

  const onDragEnd = useCallback((): void => stop(), [stop]);

  useEffect(() => stop, [stop]);

  return { containerRef, onDragStart: start, onDragEnd };
}
