import { Collection, Folder, SVGItem } from "../types";

// All functions here are pure: they return new arrays/objects and never modify
// what they're given, so React always sees the change.

export const STORAGE_KEY = "svgCollections";

/** Unique id. randomUUID needs a secure context (https or localhost), so fall back otherwise. */
export const newId = (prefix: string): string => {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
};

/** Sorts by sortOrder, then renumbers 0..n so order always matches position */
const normalizeOrder = <T extends { sortOrder: number }>(items: T[]): T[] =>
  [...items]
    .map((item, index) => ({ ...item, sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : index }))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item, index) => ({ ...item, sortOrder: index }));

/** Renumbers sortOrder to match current position */
export const renumber = <T extends { sortOrder: number }>(items: T[]): T[] =>
  items.map((item, index) => (item.sortOrder === index ? item : { ...item, sortOrder: index }));

/**
 * Parses and cleans up stored collections. Throws if the data isn't usable,
 * so the caller can keep a backup instead of silently losing it.
 */
export const parseCollections = (raw: string): Collection[] => {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Stored collections aren't a list");

  return normalizeOrder(
    parsed.map((collection: Collection) => ({
      ...collection,
      folders: normalizeOrder(
        (collection.folders ?? []).map((folder: Folder & { subFolders?: unknown }) => {
          // subFolders was never used; drop it from older saves
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { subFolders, ...rest } = folder;
          return {
            ...rest,
            items: normalizeOrder((folder.items ?? []).filter((item) => typeof item?.svgCode === "string")),
          };
        })
      ),
    }))
  );
};

const mapCollection = (
  collections: Collection[],
  collectionId: string,
  fn: (collection: Collection) => Collection
): Collection[] => collections.map((c) => (c.id === collectionId ? fn(c) : c));

const mapFolder = (
  collections: Collection[],
  collectionId: string,
  folderId: string,
  fn: (folder: Folder) => Folder
): Collection[] =>
  mapCollection(collections, collectionId, (c) => ({
    ...c,
    folders: c.folders.map((f) => (f.id === folderId ? fn(f) : f)),
  }));

const mapItem = (
  collections: Collection[],
  collectionId: string,
  folderId: string,
  itemId: string,
  fn: (item: SVGItem) => SVGItem
): Collection[] =>
  mapFolder(collections, collectionId, folderId, (f) => ({
    ...f,
    items: f.items.map((i) => (i.id === itemId ? fn(i) : i)),
  }));

export const findItem = (
  collections: Collection[],
  collectionId: string,
  folderId: string,
  itemId: string
): SVGItem | undefined =>
  collections
    .find((c) => c.id === collectionId)
    ?.folders.find((f) => f.id === folderId)
    ?.items.find((i) => i.id === itemId);

export const createCollection = (collections: Collection[], name: string): Collection[] => {
  if (!name.trim()) return collections;
  return [
    ...collections,
    { id: newId("collection"), name: name.trim(), folders: [], isOpen: true, sortOrder: collections.length },
  ];
};

export const createFolder = (collections: Collection[], collectionId: string, name: string): Collection[] => {
  if (!name.trim()) return collections;
  return mapCollection(collections, collectionId, (c) => ({
    ...c,
    isOpen: true,
    folders: [
      ...c.folders,
      { id: newId("folder"), name: name.trim(), items: [], isOpen: true, sortOrder: c.folders.length },
    ],
  }));
};

export const toggleCollection = (collections: Collection[], collectionId: string): Collection[] =>
  mapCollection(collections, collectionId, (c) => ({ ...c, isOpen: !c.isOpen }));

export const toggleFolder = (collections: Collection[], collectionId: string, folderId: string): Collection[] =>
  mapFolder(collections, collectionId, folderId, (f) => ({ ...f, isOpen: !f.isOpen }));

export const renameCollection = (collections: Collection[], collectionId: string, name: string): Collection[] =>
  name.trim() ? mapCollection(collections, collectionId, (c) => ({ ...c, name: name.trim() })) : collections;

export const renameFolder = (
  collections: Collection[],
  collectionId: string,
  folderId: string,
  name: string
): Collection[] =>
  name.trim() ? mapFolder(collections, collectionId, folderId, (f) => ({ ...f, name: name.trim() })) : collections;

export const deleteCollection = (collections: Collection[], collectionId: string): Collection[] =>
  renumber(collections.filter((c) => c.id !== collectionId));

export const deleteFolder = (collections: Collection[], collectionId: string, folderId: string): Collection[] =>
  mapCollection(collections, collectionId, (c) => ({
    ...c,
    folders: renumber(c.folders.filter((f) => f.id !== folderId)),
  }));

/**
 * Saves an SVG to a folder as a new item
 * @returns The updated collections and the new item's id
 */
export const saveSvgToFolder = (
  collections: Collection[],
  collectionId: string,
  folderId: string,
  name: string,
  svgCode: string
): { collections: Collection[]; itemId: string | null } => {
  if (!svgCode.trim()) return { collections, itemId: null };

  const itemId = newId("svg");
  const now = Date.now();
  return {
    itemId,
    collections: mapFolder(collections, collectionId, folderId, (f) => ({
      ...f,
      isOpen: true,
      items: [...f.items, { id: itemId, name, svgCode, createdAt: now, sortOrder: f.items.length }],
    })),
  };
};

/** Updates a saved SVG's name and/or code */
export const updateSvgItem = (
  collections: Collection[],
  collectionId: string,
  folderId: string,
  itemId: string,
  changes: Partial<Pick<SVGItem, "name" | "svgCode">>
): Collection[] => {
  const name = changes.name?.trim();
  if (changes.name !== undefined && !name) return collections;
  return mapItem(collections, collectionId, folderId, itemId, (i) => ({
    ...i,
    ...changes,
    ...(name ? { name } : {}),
    updatedAt: Date.now(),
  }));
};

export const deleteSvgFromFolder = (
  collections: Collection[],
  collectionId: string,
  folderId: string,
  svgId: string
): Collection[] =>
  mapFolder(collections, collectionId, folderId, (f) => ({
    ...f,
    items: renumber(f.items.filter((i) => i.id !== svgId)),
  }));
