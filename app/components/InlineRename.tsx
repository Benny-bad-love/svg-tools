"use client";

import React, { useState } from "react";

type InlineRenameProps = {
  value: string;
  onSave: (name: string) => void;
  onDone: () => void;
  className?: string;
};

/** Text input that saves on Enter or blur and cancels on Escape */
export const InlineRename: React.FC<InlineRenameProps> = ({ value, onSave, onDone, className = "" }) => {
  const [draft, setDraft] = useState(value);

  const commit = () => {
    if (draft.trim() && draft.trim() !== value) onSave(draft.trim());
    onDone();
  };

  return (
    <input
      type="text"
      value={draft}
      autoFocus
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") commit();
        else if (e.key === "Escape") onDone();
      }}
      className={`min-w-0 px-1 py-0.5 text-sm border border-blue-400 rounded bg-white dark:bg-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500 ${className}`}
      aria-label="New name"
    />
  );
};
