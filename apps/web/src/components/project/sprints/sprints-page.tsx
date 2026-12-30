import { Plus, Timer, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsPage } from "@/components/settings/settings-page";
import { SettingsSection } from "@/components/settings/settings-section";
import { SettingsEmpty } from "@/components/settings/settings-empty";
import { SettingsCard } from "@/components/settings/settings-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useCreateSprint from "@/hooks/mutations/sprint/use-create-sprint";
import useDeleteSprint from "@/hooks/mutations/sprint/use-delete-sprint";
import useGetProject from "@/hooks/queries/project/use-get-project";
import useGetSprintsByProject from "@/hooks/queries/sprint/use-get-sprints-by-project";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { formatSprintId } from "@/lib/format-sprint-id";
import { toast } from "@/lib/toast";

type SprintsPageProps = {
  projectId: string;
};

export function SprintsPage({ projectId }: SprintsPageProps) {
  const { t } = useTranslation();
  const { data: workspace } = useActiveWorkspace();
  const { data: project } = useGetProject({
    id: projectId,
    workspaceId: workspace?.id ?? "",
  });
  const { data: sprints = [] } = useGetSprintsByProject(projectId);
  const { canUpdateProjects } = useWorkspacePermission();
  const canEdit = canUpdateProjects();
  const [name, setName] = useState("");
  const { mutateAsync: createSprint, isPending } = useCreateSprint();
  const { mutateAsync: deleteSprint } = useDeleteSprint(projectId);

  const create = async () => {
    const next = name.trim();
    if (!next) return;
    try {
      await createSprint({ projectId, name: next });
      setName("");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("settings:projectSprints.createError"),
      );
    }
  };

  return (
    <SettingsPage
      title={t("settings:projectSprints.title")}
      description={
        project?.name
          ? t("settings:projectSprints.subtitle", { project: project.name })
          : t("settings:projectSprints.subtitleFallback")
      }
    >
      <SettingsSection
        title={t("settings:projectSprints.listTitle")}
        description={t("settings:projectSprints.listDescription")}
      >
        {canEdit ? (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("settings:projectSprints.namePlaceholder")}
              aria-label={t("settings:projectSprints.namePlaceholder")}
            />
            <Button type="submit" variant="outline" disabled={isPending}>
              <Plus aria-hidden="true" />
              {t("settings:projectSprints.create")}
            </Button>
          </form>
        ) : null}
        {sprints.length === 0 ? (
          <SettingsEmpty
            icon={<Timer />}
            title={t("settings:projectSprints.empty")}
            description={t("settings:projectSprints.emptyDescription")}
          />
        ) : (
          <SettingsCard>
            {sprints.map((sprint) => {
              const id = formatSprintId(project?.slug, sprint.number);
              return (
                <div
                  key={sprint.id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <Timer className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {sprint.name}
                    </p>
                    {id ? (
                      <p className="font-mono text-xs text-muted-foreground">
                        {id}
                      </p>
                    ) : null}
                  </div>
                  {canEdit ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("settings:projectSprints.delete", {
                        name: sprint.name,
                      })}
                      onClick={() => {
                        void deleteSprint({ id: sprint.id }).catch((error) => {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : t("settings:projectSprints.deleteError"),
                          );
                        });
                      }}
                    >
                      <Trash2 />
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </SettingsCard>
        )}
      </SettingsSection>
    </SettingsPage>
  );
}
