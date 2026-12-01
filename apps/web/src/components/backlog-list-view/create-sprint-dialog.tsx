import { addDays, formatISO, startOfDay } from "date-fns";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateSprint } from "@/hooks/mutations/sprint/use-create-sprint";
import { toast } from "@/lib/toast";

type CreateSprintDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
};

function toDateInputValue(date: Date) {
  return formatISO(startOfDay(date), { representation: "date" });
}

export function CreateSprintDialog({
  open,
  onOpenChange,
  projectId,
}: CreateSprintDialogProps) {
  const { t } = useTranslation();
  const { mutateAsync: createSprint, isPending } = useCreateSprint();
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(() =>
    toDateInputValue(new Date()),
  );
  const [endDate, setEndDate] = useState(() =>
    toDateInputValue(addDays(new Date(), 13)),
  );

  useEffect(() => {
    if (!open) return;
    setName("");
    const start = new Date();
    setStartDate(toDateInputValue(start));
    setEndDate(toDateInputValue(addDays(start, 13)));
  }, [open]);

  const canSubmit =
    name.trim().length > 0 && startDate.length > 0 && endDate.length > 0;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("tasks:sprints.createTitle")}
      description={t("tasks:sprints.createDescription")}
      confirmLabel={t("tasks:sprints.create")}
      pendingLabel={t("tasks:sprints.saving")}
      pending={isPending}
      destructive={false}
      confirmDisabled={!canSubmit}
      onConfirm={() => {
        void (async () => {
          try {
            await createSprint({
              projectId,
              data: {
                name: name.trim(),
                startDate: new Date(`${startDate}T00:00:00.000Z`).toISOString(),
                endDate: new Date(`${endDate}T00:00:00.000Z`).toISOString(),
              },
            });
            onOpenChange(false);
            toast.success(t("tasks:sprints.createSuccess"));
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : t("tasks:sprints.createError"),
            );
          }
        })();
      }}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sprint-name">{t("tasks:sprints.name")}</Label>
          <Input
            id="sprint-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("tasks:sprints.namePlaceholder")}
            autoFocus
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sprint-start">{t("tasks:sprints.startDate")}</Label>
            <Input
              id="sprint-start"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sprint-end">{t("tasks:sprints.endDate")}</Label>
            <Input
              id="sprint-end"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </div>
        </div>
      </div>
    </ConfirmDialog>
  );
}
