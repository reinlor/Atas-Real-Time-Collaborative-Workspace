import { memo } from "react";
import { Draggable } from "@hello-pangea/dnd";
import { GripVertical } from "lucide-react";
import { Card as CardSurface } from "@/components/ui/Card";
import MarkdownContent from "@/components/MarkdownContent";
import type { Card } from "../types/kanban.types";

interface KanbanCardProps {
  card: Card;
  index: number;
  onSelect: (card: Card) => void;
  canEdit: boolean;
}

function KanbanCard({ card, index, onSelect, canEdit }: KanbanCardProps) {
  return (
    <Draggable
      draggableId={card._id}
      index={index}
      disableInteractiveElementBlocking
      isDragDisabled={!canEdit}
    >
      {(provided, snapshot) => (
        <article
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={`w-full cursor-grab rounded-xl active:cursor-grabbing ${snapshot.isDragging ? "scale-[1.02] rotate-1" : ""}`}
        >
          <CardSurface
            size="sm"
            className={`gap-0 border-border bg-background py-0 text-foreground shadow-sm transition-[border-color,box-shadow] ${snapshot.isDragging ? "border-brand shadow-xl ring-2 ring-brand/30" : "hover:border-brand/50 hover:shadow-md"}`}
          >
            <div
              {...provided.dragHandleProps}
              className={`flex touch-none items-center gap-2 rounded-t-xl px-3 pt-3 ${canEdit ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
              aria-label={canEdit ? `Drag ${card.title}` : undefined}
            >
              <GripVertical aria-hidden="true" className="size-4 shrink-0 text-muted-foreground/70" />
              <span className="min-w-0 flex-1 break-words text-sm font-semibold text-foreground">{card.title}</span>
            </div>
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelect(card)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(card);
                }
              }}
              className="cursor-pointer px-3 pb-3 pt-1 outline-none focus-visible:rounded-b-xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
              aria-label={`Open card ${card.title}`}
            >
              {card.description ? (
                <MarkdownContent className="line-clamp-3 break-words text-xs leading-relaxed text-muted-foreground [&_p]:mb-1 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_a]:text-brand [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono">
                  {card.description}
                </MarkdownContent>
              ) : null}
            </div>
          </CardSurface>
        </article>
      )}
    </Draggable>
  );
}

export default memo(KanbanCard);
