"use client";

import { createContext, useContext, useState, ReactNode, Dispatch, SetStateAction } from "react";

interface UnsavedContextType {
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (val: boolean) => void;
  saveChangesFn: (() => Promise<boolean>) | null;
  setSaveChangesFn: Dispatch<SetStateAction<(() => Promise<boolean>) | null>>;
}

export const UnsavedContext = createContext<UnsavedContextType>({
  hasUnsavedChanges: false,
  setHasUnsavedChanges: () => {},
  saveChangesFn: null,
  setSaveChangesFn: () => {}
});

export const UnsavedProvider = ({ children }: { children: ReactNode }) => {
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saveChangesFn, setSaveChangesFn] = useState<(() => Promise<boolean>) | null>(null);

  return (
    <UnsavedContext.Provider value={{ hasUnsavedChanges, setHasUnsavedChanges, saveChangesFn, setSaveChangesFn }}>
      {children}
    </UnsavedContext.Provider>
  );
};

export const useUnsaved = () => useContext(UnsavedContext);
