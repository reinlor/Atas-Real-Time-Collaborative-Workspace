import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";
import MarkdownContent from "@/components/MarkdownContent";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TextInput } from "@/components/ui/TextInput";
import { getApiErrorMessage } from "@/lib/apiClient";
import { kanbanApi } from "../api/kanbanApi";
import type { Card } from "../types/kanban.types";

interface CardDetailsModalProps {
  card: Card | null;
  isOpen: boolean;
  onClose: () => void;
  onCardUpdated: (card: Card) => void;
  onCardDeleted: (cardId: string) => void;
  canEdit: boolean;
}

export default function CardDetailsModal({
  card,
  isOpen,
  onClose,
  onCardUpdated,
  onCardDeleted,
  canEdit,
}: CardDetailsModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  useEffect(() => {
    setTitle(card?.title ?? "");
    setDescription(card?.description ?? "");
    setActiveTab(canEdit ? "edit" : "preview");
    setShowConfirmDelete(false);
  }, [card, canEdit]);

  const handleSave = useCallback(async () => {
    if (!card || !canEdit) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.error("Card title cannot be empty.");
      return;
    }
    setIsSaving(true);
    try {
      const response = await kanbanApi.updateCard(card._id, {
        title: trimmedTitle,
        description,
      });
      const updatedCard = response.card ?? {
        ...card,
        title: trimmedTitle,
        description,
      };
      toast.success("Card updated successfully!");
      onCardUpdated(updatedCard);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to update card."));
    } finally {
      setIsSaving(false);
    }
  }, [canEdit, card, description, onCardUpdated, onClose, title]);

  const handleDelete = useCallback(async () => {
    if (!card || !canEdit) return;
    setIsDeleting(true);
    try {
      await kanbanApi.deleteCard(card._id);
      toast.success("Card deleted successfully!");
      onCardDeleted(card._id);
      setShowConfirmDelete(false);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to delete card."));
    } finally {
      setIsDeleting(false);
    }
  }, [canEdit, card, onCardDeleted, onClose]);

  const handleCancelDelete = useCallback(() => {
    if (!isDeleting) setShowConfirmDelete(false);
  }, [isDeleting]);

  if (!isOpen || !card) return null;

  return (
    <>
      <dialog
        open
        className="fixed inset-0 z-50 m-auto flex max-h-[85vh] w-[calc(100%-2rem)] max-w-2xl flex-col gap-4 overflow-y-auto rounded-2xl border border-divider bg-input p-6 text-primary shadow-2xl shadow-black/20 backdrop:bg-black/60 backdrop:backdrop-blur-[2px]"
      >
        <div className="flex items-center justify-between border-b border-divider pb-3">
          <span className="text-xs font-mono uppercase tracking-wider text-brand">
            Card Details
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card details"
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-secondary transition-colors hover:bg-main hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <label className="block text-xs font-medium text-secondary">
          Card Title
          <TextInput
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Card title..."
            disabled={!canEdit}
            className="mt-1"
          />
        </label>
        <section className="flex min-h-[220px] flex-1 flex-col">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-secondary">
              Description (Markdown)
            </span>
            <div className="flex gap-1 rounded-lg border border-divider bg-main p-1">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setActiveTab("edit")}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${activeTab === "edit" ? "bg-[var(--accent-soft)] text-[color:var(--accent-text)]" : "text-secondary hover:bg-input hover:text-primary"}`}
                >
                  Write
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${activeTab === "preview" ? "bg-[var(--accent-soft)] text-[color:var(--accent-text)]" : "text-secondary hover:bg-input hover:text-primary"}`}
              >
                Preview
              </button>
            </div>
          </div>
          {activeTab === "edit" && canEdit ? (
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add detailed notes, checklists, or links..."
              className="min-h-[160px] w-full flex-1 resize-none rounded-lg border border-divider bg-main p-3 font-mono text-sm text-primary outline-none placeholder:text-secondary focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20"
            />
          ) : (
            <div className="min-h-[160px] w-full flex-1 overflow-y-auto rounded-lg border border-divider bg-main p-3 text-sm text-primary">
              {description ? (
                <MarkdownContent className="break-words [&_p]:mb-3 [&_pre]:mb-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-input [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[color:var(--accent-text)] [&_a]:underline [&_code]:rounded [&_code]:bg-input [&_code]:px-1 [&_code]:font-mono [&_table]:w-full [&_th]:border [&_th]:border-divider [&_th]:p-1 [&_td]:border [&_td]:border-divider [&_td]:p-1">
                  {description}
                </MarkdownContent>
              ) : (
                <p className="text-xs italic text-secondary">
                  Nothing to preview yet.
                </p>
              )}
            </div>
          )}
        </section>
        <div className="flex items-center justify-between border-t border-divider pt-3">
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowConfirmDelete(true)}
              className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger"
            >
              Delete Card
            </button>
          )}
          <div className="ml-auto flex items-center gap-2">
            <Button variant="secondary" onClick={onClose}>
              {canEdit ? "Cancel" : "Close"}
            </Button>
            {canEdit && (
              <Button onClick={() => void handleSave()} isLoading={isSaving}>
                Save Changes
              </Button>
            )}
          </div>
        </div>
      </dialog>
      <Modal
        title="Delete Card"
        content={`Are you sure you want to delete “${card.title}”?`}
        display={showConfirmDelete}
        onConfirm={() => void handleDelete()}
        onCancel={handleCancelDelete}
        confirmIsLoading={isDeleting}
      />
    </>
  );
}
