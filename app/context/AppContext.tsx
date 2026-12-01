"use client";

import React from "react";
import { CollectionsProvider } from "./CollectionsContext";
import { SvgProvider } from "./SvgContext";
import { ToastProvider } from "./ToastContext";

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <ToastProvider>
      <SvgProvider>
        <CollectionsProvider>{children}</CollectionsProvider>
      </SvgProvider>
    </ToastProvider>
  );
};
