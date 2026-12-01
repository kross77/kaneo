import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type BoardSprintScope = "sprint" | "all";

type BoardSprintScopeState = {
  byProject: Record<string, BoardSprintScope>;
  getScope: (projectId: string) => BoardSprintScope;
  setScope: (projectId: string, scope: BoardSprintScope) => void;
};

export const useBoardSprintScopeStore = create<BoardSprintScopeState>()(
  persist(
    (set, get) => ({
      byProject: {},
      getScope: (projectId) => get().byProject[projectId] ?? "sprint",
      setScope: (projectId, scope) =>
        set((state) => ({
          byProject: { ...state.byProject, [projectId]: scope },
        })),
    }),
    {
      name: "kaneo-board-sprint-scope",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
