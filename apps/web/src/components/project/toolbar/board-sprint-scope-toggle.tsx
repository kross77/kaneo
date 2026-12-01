import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useBoardSprintScopeStore } from "@/store/board-sprint-scope";

type BoardSprintScopeToggleProps = {
  projectId: string;
};

export function BoardSprintScopeToggle({
  projectId,
}: BoardSprintScopeToggleProps) {
  const { t } = useTranslation();
  const scope = useBoardSprintScopeStore((state) => state.getScope(projectId));
  const setScope = useBoardSprintScopeStore((state) => state.setScope);

  return (
    <div
      className="inline-flex items-center rounded-md border border-border/70 bg-background p-0.5"
      role="group"
      aria-label={t("tasks:sprints.boardScopeLabel")}
    >
      <Button
        type="button"
        size="sm"
        variant={scope === "sprint" ? "secondary" : "ghost"}
        className="h-7 px-2 text-xs"
        aria-pressed={scope === "sprint"}
        onClick={() => setScope(projectId, "sprint")}
      >
        {t("tasks:sprints.boardScopeSprint")}
      </Button>
      <Button
        type="button"
        size="sm"
        variant={scope === "all" ? "secondary" : "ghost"}
        className="h-7 px-2 text-xs"
        aria-pressed={scope === "all"}
        onClick={() => setScope(projectId, "all")}
      >
        {t("tasks:sprints.boardScopeAll")}
      </Button>
    </div>
  );
}
