import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCompleteSprint } from "@/hooks/mutations/sprint/use-complete-sprint";
import { toast } from "@/lib/toast";
import type Sprint from "@/types/sprint";

type CompleteSprintDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sprint: Sprint | null;
  destinations: Sprint[];
};

export function CompleteSprintDialog({
  open,
  onOpenChange,
  sprint,
  destinations,
}: CompleteSprintDialogProps) {
  const { t } = useTranslation();
  const { mutateAsync: completeSprint, isPending } = useCompleteSprint();
  const [destination, setDestination] = useState<string>("backlog");

  useEffect(() => {
    if (open) setDestination("backlog");
  }, [open]);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("tasks:sprints.completeTitle")}
      description={t("tasks:sprints.completeDescription", {
        name: sprint?.name ?? "",
      })}
      confirmLabel={t("tasks:sprints.complete")}
      pendingLabel={t("tasks:sprints.saving")}
      pending={isPending}
      destructive={false}
      confirmDisabled={!sprint}
      onConfirm={() => {
        if (!sprint) return;
        void (async () => {
          try {
            await completeSprint({
              id: sprint.id,
              projectId: sprint.projectId,
              ...(destination === "backlog"
                ? { destination: "backlog" as const }
                : { destinationSprintId: destination }),
            });
            onOpenChange(false);
            toast.success(t("tasks:sprints.completeSuccess"));
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : t("tasks:sprints.completeError"),
            );
          }
        })();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="sprint-destination">
          {t("tasks:sprints.incompleteDestination")}
        </Label>
        <Select
          value={destination}
          onValueChange={(value) => {
            if (typeof value === "string") setDestination(value);
          }}
        >
          <SelectTrigger id="sprint-destination">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="backlog">
              {t("tasks:sprints.destinationBacklog")}
            </SelectItem>
            {destinations.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </ConfirmDialog>
  );
}
