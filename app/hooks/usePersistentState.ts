"use client";

import { useEffect, useRef, useState } from "react";

type Options<T> = {
  deserialize?: (raw: string) => T;
  serialize?: (value: T) => string;
  /** Called when the stored value can't be read. `raw` is what was in storage. */
  onLoadError?: (error: unknown, raw: string | null) => void;
  /** Called when saving fails, e.g. the browser's storage quota is full */
  onSaveError?: (error: unknown) => void;
};

/**
 * useState backed by localStorage. The stored value is read after the first
 * render (so server and client markup match), and nothing is written until it
 * has been read, so the default never overwrites saved data.
 */
export function usePersistentState<T>(key: string, initial: T, options: Options<T> = {}) {
  const [value, setValue] = useState<T>(initial);
  const [hydrated, setHydrated] = useState(false);
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    const { deserialize = JSON.parse, onLoadError } = optionsRef.current;
    let raw: string | null = null;
    let loaded: { value: T } | null = null;
    try {
      raw = localStorage.getItem(key);
      if (raw !== null) loaded = { value: deserialize(raw) };
    } catch (error) {
      onLoadError?.(error, raw);
    }
    // Browser storage can only be read after hydration, so this has to happen in an effect
    if (loaded) setValue(loaded.value);
    setHydrated(true);
  }, [key]);

  useEffect(() => {
    if (!hydrated) return;
    const { serialize = JSON.stringify, onSaveError } = optionsRef.current;
    try {
      localStorage.setItem(key, serialize(value));
    } catch (error) {
      onSaveError?.(error);
    }
  }, [key, value, hydrated]);

  return [value, setValue, hydrated] as const;
}
