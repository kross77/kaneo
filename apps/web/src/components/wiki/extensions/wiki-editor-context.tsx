import { createContext, useContext } from "react";
import type { WikiPageMeta } from "@/types/wiki";

export type WikiEditorContextValue = {
  workspaceId: string;
  pageId: string;
  pages: WikiPageMeta[];
  onNavigatePage: (pageId: string) => void;
};

const WikiEditorContext = createContext<WikiEditorContextValue | null>(null);

export function WikiEditorProvider({
  value,
  children,
}: {
  value: WikiEditorContextValue;
  children: React.ReactNode;
}) {
  return (
    <WikiEditorContext.Provider value={value}>
      {children}
    </WikiEditorContext.Provider>
  );
}

export function useWikiEditorContext() {
  const value = useContext(WikiEditorContext);
  if (!value) {
    throw new Error(
      "useWikiEditorContext must be used inside WikiEditorProvider",
    );
  }
  return value;
}

export function useWikiEditorContextOptional() {
  return useContext(WikiEditorContext);
}
