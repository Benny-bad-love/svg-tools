"use client";

import React, { createContext, useContext, useState } from "react";
import { Collection, DragItem, SVGItem, SvgLocation } from "../types";
import {
  STORAGE_KEY,
  createCollection,
  createFolder,
  deleteCollection,
  deleteFolder,
  deleteSvgFromFolder,
  findItem,
  parseCollections,
  renameCollection as renameCollectionUtil,
  renameFolder as renameFolderUtil,
  saveSvgToFolder as saveToFolder,
  toggleCollection,
  toggleFolder,
  updateSvgItem,
} from "../utils/collectionUtils";
import { handleDrop } from "../utils/dragDropUtils";
import { usePersistentState } from "../hooks/usePersistentState";
import { useSvg } from "./SvgContext";
import { useToast } from "./ToastContext";

type CollectionsContextType = {
  collections: Collection[];
  activeCollection: string | null;
  activeFolder: string | null;
  draggedItem: DragItem | null;
  dragOverItem: DragItem | null;

  /** The saved SVG currently loaded in the editor, if any */
  loadedItem: SvgLocation | null;
  loadedSvg: SVGItem | undefined;

  // Collection actions
  setActiveCollection: (id: string | null) => void;
  setActiveFolder: (id: string | null) => void;
  addCollection: (name: string) => void;
  removeCollection: (id: string) => void;
  renameCollection: (id: string, name: string) => void;
  toggleCollectionOpen: (id: string) => void;

  // Folder actions
  addFolder: (collectionId: string, name: string) => void;
  removeFolder: (collectionId: string, folderId: string) => void;
  renameFolder: (collectionId: string, folderId: string, name: string) => void;
  toggleFolderOpen: (collectionId: string, folderId: string) => void;

  // SVG actions
  saveSvgToFolder: (collectionId: string, folderId: string, name: string, svgCode: string) => void;
  loadSvgFromFolder: (item: SVGItem, collectionId: string, folderId: string) => void;
  removeSvgFromFolder: (collectionId: string, folderId: string, svgId: string) => void;
  renameSvg: (collectionId: string, folderId: string, svgId: string, name: string) => void;
  /** Saves the editor's code and file name over the loaded SVG */
  updateLoadedSvg: () => void;
  /** Stops tracking the loaded SVG (e.g. when the editor gets unrelated content) */
  detachLoadedSvg: () => void;

  // Drag and drop actions
  setDraggedItem: (item: DragItem | null) => void;
  setDragOverItem: (item: DragItem | null) => void;
  handleItemDrop: () => void;
};

export const CollectionsContext = createContext<CollectionsContextType | undefined>(undefined);

export const CollectionsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { notify } = useToast();
  const { svgCode, fileName, setSvgCode, setFileName } = useSvg();

  const [collections, setCollections] = usePersistentState<Collection[]>(STORAGE_KEY, [], {
    deserialize: parseCollections,
    onLoadError: (_error, raw) => {
      // Keep the unreadable data rather than overwriting it, in case it can be recovered
      if (raw) {
        try {
          const alreadyBackedUp = Object.keys(localStorage).some(
            (k) => k.startsWith(`${STORAGE_KEY}.backup-`) && localStorage.getItem(k) === raw
          );
          if (!alreadyBackedUp) localStorage.setItem(`${STORAGE_KEY}.backup-${Date.now()}`, raw);
        } catch {
          /* storage full; nothing more we can do */
        }
      }
      notify("Your saved collections couldn't be read. A backup copy was kept in browser storage.", "error");
    },
    onSaveError: () => {
      notify("Browser storage is full, so this change wasn't saved. Delete some SVGs to free up space.", "error");
    },
  });

  const [activeCollection, setActiveCollection] = useState<string | null>(null);
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [draggedItem, setDraggedItem] = useState<DragItem | null>(null);
  const [dragOverItem, setDragOverItem] = useState<DragItem | null>(null);
  const [loadedItem, setLoadedItem] = useState<SvgLocation | null>(null);

  const loadedSvg = loadedItem
    ? findItem(collections, loadedItem.collectionId, loadedItem.folderId, loadedItem.itemId)
    : undefined;

  // Collection actions
  const addCollection = (name: string) => {
    setCollections((prev) => createCollection(prev, name));
  };

  const removeCollection = (id: string) => {
    setCollections((prev) => deleteCollection(prev, id));
    if (activeCollection === id) {
      setActiveCollection(null);
      setActiveFolder(null);
    }
  };

  const renameCollection = (id: string, name: string) => {
    setCollections((prev) => renameCollectionUtil(prev, id, name));
  };

  const toggleCollectionOpen = (id: string) => {
    setCollections((prev) => toggleCollection(prev, id));
  };

  // Folder actions
  const addFolder = (collectionId: string, name: string) => {
    setCollections((prev) => createFolder(prev, collectionId, name));
  };

  const removeFolder = (collectionId: string, folderId: string) => {
    setCollections((prev) => deleteFolder(prev, collectionId, folderId));
    if (activeFolder === folderId) {
      setActiveFolder(null);
    }
  };

  const renameFolder = (collectionId: string, folderId: string, name: string) => {
    setCollections((prev) => renameFolderUtil(prev, collectionId, folderId, name));
  };

  const toggleFolderOpen = (collectionId: string, folderId: string) => {
    setCollections((prev) => toggleFolder(prev, collectionId, folderId));
  };

  // SVG actions
  const saveSvgToFolder = (collectionId: string, folderId: string, name: string, code: string) => {
    const result = saveToFolder(collections, collectionId, folderId, name, code);
    if (!result.itemId) return;
    setCollections(result.collections);
    // The editor now shows this saved SVG, so later edits can update it
    setLoadedItem({ collectionId, folderId, itemId: result.itemId });
    notify(`Saved "${name}"`, "success");
  };

  const loadSvgFromFolder = (item: SVGItem, collectionId: string, folderId: string): void => {
    setActiveCollection(collectionId);
    setActiveFolder(folderId);
    setSvgCode(item.svgCode);
    setFileName(item.name);
    setLoadedItem({ collectionId, folderId, itemId: item.id });
  };

  const removeSvgFromFolder = (collectionId: string, folderId: string, svgId: string) => {
    setCollections((prev) => deleteSvgFromFolder(prev, collectionId, folderId, svgId));
    if (loadedItem?.itemId === svgId) setLoadedItem(null);
  };

  const renameSvg = (collectionId: string, folderId: string, svgId: string, name: string) => {
    setCollections((prev) => updateSvgItem(prev, collectionId, folderId, svgId, { name }));
    if (loadedItem?.itemId === svgId && name.trim()) setFileName(name.trim());
  };

  const updateLoadedSvg = () => {
    if (!loadedItem || !loadedSvg) return;
    const { collectionId, folderId, itemId } = loadedItem;
    setCollections((prev) => updateSvgItem(prev, collectionId, folderId, itemId, { name: fileName, svgCode }));
    notify(`Updated "${fileName.trim() || loadedSvg.name}"`, "success");
  };

  const detachLoadedSvg = () => setLoadedItem(null);

  // Drag and drop actions
  const handleItemDrop = () => {
    if (draggedItem && dragOverItem) {
      const dragged = draggedItem;
      const over = dragOverItem;
      setCollections((prev) => handleDrop(prev, dragged, over));
    }
    setDraggedItem(null);
    setDragOverItem(null);
  };

  const value = {
    collections,
    activeCollection,
    activeFolder,
    draggedItem,
    dragOverItem,
    loadedItem,
    loadedSvg,

    setActiveCollection,
    setActiveFolder,
    addCollection,
    removeCollection,
    renameCollection,
    toggleCollectionOpen,

    addFolder,
    removeFolder,
    renameFolder,
    toggleFolderOpen,

    saveSvgToFolder,
    loadSvgFromFolder,
    removeSvgFromFolder,
    renameSvg,
    updateLoadedSvg,
    detachLoadedSvg,

    setDraggedItem,
    setDragOverItem,
    handleItemDrop,
  };

  return <CollectionsContext.Provider value={value}>{children}</CollectionsContext.Provider>;
};

// Custom hook to use the collections context
export const useCollections = () => {
  const context = useContext(CollectionsContext);
  if (context === undefined) {
    throw new Error("useCollections must be used within a CollectionsProvider");
  }
  return context;
};
