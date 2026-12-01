// Types for SVG collection system
export type SVGItem = {
  id: string;
  name: string;
  svgCode: string;
  createdAt: number;
  updatedAt?: number;
  sortOrder: number;
};

export type Folder = {
  id: string;
  name: string;
  items: SVGItem[];
  isOpen: boolean;
  sortOrder: number;
};

export type Collection = {
  id: string;
  name: string;
  folders: Folder[];
  isOpen: boolean;
  sortOrder: number;
};

export type DragItem = {
  type: 'collection' | 'folder' | 'svg';
  id: string;
  parentId?: string;
};

/** Where a saved SVG lives, so it can be updated after being loaded into the editor */
export type SvgLocation = {
  collectionId: string;
  folderId: string;
  itemId: string;
};
