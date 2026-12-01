import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type WikiPendingComment = {
  quote: string;
  from: number;
  to: number;
  blockId: string;
};

type WikiShellUiValue = {
  sidePanel: "comments" | "history" | null;
  setSidePanel: (panel: "comments" | "history" | null) => void;
  pendingComment: WikiPendingComment | null;
  openComments: (pending?: WikiPendingComment | null) => void;
  clearPendingComment: () => void;
};

const WikiShellUiContext = createContext<WikiShellUiValue | null>(null);

export function WikiShellUiProvider({ children }: { children: ReactNode }) {
  const [sidePanel, setSidePanel] = useState<"comments" | "history" | null>(
    null,
  );
  const [pendingComment, setPendingComment] =
    useState<WikiPendingComment | null>(null);

  const openComments = useCallback((pending?: WikiPendingComment | null) => {
    setPendingComment(pending ?? null);
    setSidePanel("comments");
  }, []);

  const clearPendingComment = useCallback(() => {
    setPendingComment(null);
  }, []);

  const value = useMemo(
    () => ({
      sidePanel,
      setSidePanel: (panel: "comments" | "history" | null) => {
        setSidePanel(panel);
        if (panel !== "comments") setPendingComment(null);
      },
      pendingComment,
      openComments,
      clearPendingComment,
    }),
    [sidePanel, pendingComment, openComments, clearPendingComment],
  );

  return (
    <WikiShellUiContext.Provider value={value}>
      {children}
    </WikiShellUiContext.Provider>
  );
}

export function useWikiShellUi() {
  const value = useContext(WikiShellUiContext);
  if (!value) {
    throw new Error("useWikiShellUi must be used inside WikiShellUiProvider");
  }
  return value;
}
