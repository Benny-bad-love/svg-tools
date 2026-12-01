import { Collection, DragItem } from "../types";
import { renumber } from "./collectionUtils";

/**
 * Moves the item with `draggedId` to the position of `dropId`.
 * Returns a new array (or the original if nothing changed).
 */
const moveById = <T extends { id: string; sortOrder: number }>(items: T[], draggedId: string, dropId: string): T[] => {
  if (draggedId === dropId) return items;
  const from = items.findIndex((i) => i.id === draggedId);
  const to = items.findIndex((i) => i.id === dropId);
  if (from === -1 || to === -1) return items;

  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return renumber(next);
};

export const reorderCollections = (collections: Collection[], draggedId: string, dropId: string): Collection[] =>
  moveById(collections, draggedId, dropId);

export const reorderFolders = (
  collections: Collection[],
  collectionId: string,
  draggedId: string,
  dropId: string
): Collection[] =>
  collections.map((c) => (c.id === collectionId ? { ...c, folders: moveById(c.folders, draggedId, dropId) } : c));

export const reorderSvgs = (
  collections: Collection[],
  collectionId: string,
  folderId: string,
  draggedId: string,
  dropId: string
): Collection[] =>
  collections.map((c) =>
    c.id === collectionId
      ? {
          ...c,
          folders: c.folders.map((f) => (f.id === folderId ? { ...f, items: moveById(f.items, draggedId, dropId) } : f)),
        }
      : c
  );

/**
 * Handle drop operation based on dragged and target items.
 * Items can only be reordered among siblings of the same type.
 */
export const handleDrop = (collections: Collection[], draggedItem: DragItem, dropItem: DragItem): Collection[] => {
  if (draggedItem.type !== dropItem.type || draggedItem.id === dropItem.id) return collections;
  if ((draggedItem.parentId ?? "") !== (dropItem.parentId ?? "")) return collections;

  switch (draggedItem.type) {
    case "collection":
      return reorderCollections(collections, draggedItem.id, dropItem.id);
    case "folder":
      return reorderFolders(collections, draggedItem.parentId ?? "", draggedItem.id, dropItem.id);
    case "svg": {
      const [collectionId, folderId] = (draggedItem.parentId ?? "").split(":");
      return collectionId && folderId
        ? reorderSvgs(collections, collectionId, folderId, draggedItem.id, dropItem.id)
        : collections;
    }
  }
};
