import { addDays, differenceInCalendarDays, startOfDay } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useUpdateSprint } from "@/hooks/mutations/sprint/use-update-sprint";
import { cn } from "@/lib/cn";
import { toast } from "@/lib/toast";
import type Sprint from "@/types/sprint";

const CLICK_MOVE_THRESHOLD_PX = 4;
const MOBILE_MOVE_THRESHOLD_PX = 14;
const MIN_INLINE_LABEL_PX = 120;
const MIN_TOUCH_RESIZABLE_PX = 120;

type ScheduledSprint = Sprint & {
  scheduleStart: Date;
  scheduleEnd: Date;
};

type GanttSprintBarProps = {
  sprint: ScheduledSprint;
  timeline: {
    days: Date[];
    rangeStart: Date;
    gridTemplateColumns: string;
  };
  pixelsPerDay: number;
  isMobile?: boolean;
};

function getBarGridColumns(
  scheduleStart: Date,
  scheduleEnd: Date,
  rangeStart: Date,
  trackCount: number,
): { barInView: boolean; lineStart: number; lineEnd: number } {
  const startIndex = differenceInCalendarDays(scheduleStart, rangeStart);
  const endIndex = differenceInCalendarDays(scheduleEnd, rangeStart);
  const barInView = endIndex >= 0 && startIndex < trackCount && trackCount > 0;
  if (!barInView) {
    return { barInView: false, lineStart: 1, lineEnd: 1 };
  }
  const lineStart = Math.max(1, Math.min(startIndex + 1, trackCount));
  const lineEnd = Math.max(
    lineStart + 1,
    Math.min(endIndex + 2, trackCount + 1),
  );
  return { barInView: true, lineStart, lineEnd };
}

function toIsoDay(d: Date) {
  return startOfDay(d).toISOString();
}

export function GanttSprintBar({
  sprint,
  timeline,
  pixelsPerDay,
  isMobile = false,
}: GanttSprintBarProps) {
  const { t } = useTranslation();
  const { mutateAsync: updateSprint } = useUpdateSprint();
  const editable = sprint.status !== "completed";
  const [dragDisplay, setDragDisplay] = useState<{
    start: Date;
    end: Date;
  } | null>(null);

  useEffect(() => {
    if (!dragDisplay) return;
    const startMatches =
      differenceInCalendarDays(sprint.scheduleStart, dragDisplay.start) === 0;
    const endMatches =
      differenceInCalendarDays(sprint.scheduleEnd, dragDisplay.end) === 0;
    if (startMatches && endMatches) {
      setDragDisplay(null);
    }
  }, [dragDisplay, sprint.scheduleEnd, sprint.scheduleStart]);

  const displayStart = dragDisplay?.start ?? sprint.scheduleStart;
  const displayEnd = dragDisplay?.end ?? sprint.scheduleEnd;

  const trackCount = timeline.days.length;
  const { barInView, lineStart, lineEnd } = getBarGridColumns(
    displayStart,
    displayEnd,
    timeline.rangeStart,
    trackCount,
  );

  const startIsVisible =
    differenceInCalendarDays(sprint.scheduleStart, timeline.rangeStart) >= 0;
  const endIsVisible =
    differenceInCalendarDays(sprint.scheduleEnd, timeline.rangeStart) <
    trackCount;

  const persistDates = useCallback(
    async (nextStart: Date, nextEnd: Date): Promise<boolean> => {
      try {
        await updateSprint({
          id: sprint.id,
          projectId: sprint.projectId,
          data: {
            startDate: toIsoDay(nextStart),
            endDate: toIsoDay(nextEnd),
          },
        });
        return true;
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t("tasks:sprints.updateDatesError"),
        );
        return false;
      }
    },
    [sprint.id, sprint.projectId, updateSprint, t],
  );

  const pxPerDay = Math.max(pixelsPerDay, 1e-6);
  const moveThresholdPx = isMobile
    ? MOBILE_MOVE_THRESHOLD_PX
    : CLICK_MOVE_THRESHOLD_PX;

  const handleResizeLeftPointerDown = (event: React.PointerEvent) => {
    if (!editable) return;
    event.preventDefault();
    event.stopPropagation();
    const originX = event.clientX;
    const initialStart = sprint.scheduleStart;
    const initialEnd = sprint.scheduleEnd;
    const startIdx = differenceInCalendarDays(
      initialStart,
      timeline.rangeStart,
    );
    const endIdx = differenceInCalendarDays(initialEnd, timeline.rangeStart);

    const onMove = (ev: PointerEvent) => {
      const deltaDays = Math.round((ev.clientX - originX) / pxPerDay);
      let nextStartIdx = startIdx + deltaDays;
      nextStartIdx = Math.max(0, Math.min(nextStartIdx, endIdx));
      const nextStart = timeline.days[nextStartIdx] ?? initialStart;
      setDragDisplay({ start: nextStart, end: initialEnd });
    };

    const onUp = async (ev: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      if (ev.type === "pointercancel") {
        setDragDisplay(null);
        return;
      }
      const deltaDays = Math.round((ev.clientX - originX) / pxPerDay);
      let nextStartIdx = startIdx + deltaDays;
      nextStartIdx = Math.max(0, Math.min(nextStartIdx, endIdx));
      const nextStart = timeline.days[nextStartIdx] ?? initialStart;
      if (nextStart.getTime() === initialStart.getTime()) {
        setDragDisplay(null);
        return;
      }
      const ok = await persistDates(nextStart, initialEnd);
      if (!ok) setDragDisplay(null);
    };

    const onCancel = onUp;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const handleResizeRightPointerDown = (event: React.PointerEvent) => {
    if (!editable) return;
    event.preventDefault();
    event.stopPropagation();
    const originX = event.clientX;
    const initialStart = sprint.scheduleStart;
    const initialEnd = sprint.scheduleEnd;
    const startIdx = differenceInCalendarDays(
      initialStart,
      timeline.rangeStart,
    );
    const endIdx = differenceInCalendarDays(initialEnd, timeline.rangeStart);

    const onMove = (ev: PointerEvent) => {
      const deltaDays = Math.round((ev.clientX - originX) / pxPerDay);
      let nextEndIdx = endIdx + deltaDays;
      nextEndIdx = Math.max(startIdx, Math.min(nextEndIdx, trackCount - 1));
      const nextEnd = timeline.days[nextEndIdx] ?? initialEnd;
      setDragDisplay({ start: initialStart, end: nextEnd });
    };

    const onUp = async (ev: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      if (ev.type === "pointercancel") {
        setDragDisplay(null);
        return;
      }
      const deltaDays = Math.round((ev.clientX - originX) / pxPerDay);
      let nextEndIdx = endIdx + deltaDays;
      nextEndIdx = Math.max(startIdx, Math.min(nextEndIdx, trackCount - 1));
      const nextEnd = timeline.days[nextEndIdx] ?? initialEnd;
      if (nextEnd.getTime() === initialEnd.getTime()) {
        setDragDisplay(null);
        return;
      }
      const ok = await persistDates(initialStart, nextEnd);
      if (!ok) setDragDisplay(null);
    };

    const onCancel = onUp;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const handleMovePointerDown = (event: React.PointerEvent) => {
    if (!editable || event.button !== 0) return;
    event.preventDefault();
    const originX = event.clientX;
    const initialStart = sprint.scheduleStart;
    const initialEnd = sprint.scheduleEnd;
    if (!startIsVisible || !endIsVisible) return;
    const durationDays = differenceInCalendarDays(initialEnd, initialStart);
    const startIdx = differenceInCalendarDays(
      initialStart,
      timeline.rangeStart,
    );

    const onMove = (ev: PointerEvent) => {
      const deltaDays = Math.round((ev.clientX - originX) / pxPerDay);
      let nextStartIdx = startIdx + deltaDays;
      const maxStart = trackCount - 1 - durationDays;
      nextStartIdx = Math.max(0, Math.min(nextStartIdx, maxStart));
      const nextStart = timeline.days[nextStartIdx] ?? initialStart;
      const nextEnd = addDays(nextStart, durationDays);
      setDragDisplay({ start: nextStart, end: nextEnd });
    };

    const onUp = async (ev: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      if (ev.type === "pointercancel") {
        setDragDisplay(null);
        return;
      }
      const moved = Math.abs(ev.clientX - originX);
      const deltaDays = Math.round((ev.clientX - originX) / pxPerDay);
      let nextStartIdx = startIdx + deltaDays;
      const maxStart = trackCount - 1 - durationDays;
      nextStartIdx = Math.max(0, Math.min(nextStartIdx, maxStart));
      const nextStart = timeline.days[nextStartIdx] ?? initialStart;
      const nextEnd = addDays(nextStart, durationDays);

      if (moved < moveThresholdPx) {
        setDragDisplay(null);
        return;
      }
      if (
        nextStart.getTime() === initialStart.getTime() &&
        nextEnd.getTime() === initialEnd.getTime()
      ) {
        setDragDisplay(null);
        return;
      }
      const ok = await persistDates(nextStart, nextEnd);
      if (!ok) setDragDisplay(null);
    };

    const onCancel = onUp;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  if (!barInView || lineEnd <= lineStart) {
    return null;
  }

  const barWidthPx = (lineEnd - lineStart) * pxPerDay;
  const labelOutside =
    isMobile && barWidthPx < MIN_INLINE_LABEL_PX && lineEnd <= trackCount;
  const showResizeHandles =
    editable && (!isMobile || barWidthPx >= MIN_TOUCH_RESIZABLE_PX);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[1] grid items-center"
      style={{
        gridTemplateColumns: timeline.gridTemplateColumns,
      }}
    >
      <div
        style={{ gridColumn: `${lineStart} / ${lineEnd}` }}
        className={cn(
          "group pointer-events-auto relative mx-1 flex min-h-[44px] min-w-0 items-stretch overflow-hidden rounded-md border text-left text-sm font-medium leading-none shadow-sm sm:h-11 sm:min-h-0",
          sprint.status === "active"
            ? "border-primary/40 bg-background text-foreground hover:border-primary/55"
            : sprint.status === "completed"
              ? "border-border/70 bg-muted/40 text-muted-foreground"
              : "border-primary/25 bg-background text-foreground hover:border-primary/40",
        )}
      >
        {showResizeHandles && (
          <button
            type="button"
            aria-label={t("tasks:gantt.resizeStart")}
            disabled={!startIsVisible}
            onPointerDown={handleResizeLeftPointerDown}
            className={cn(
              "relative z-20 shrink-0 cursor-ew-resize touch-none border-r border-primary/15 bg-primary/8 hover:bg-primary/18",
              "min-h-[44px] w-6 sm:min-h-0 sm:w-2",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
            )}
          />
        )}
        <button
          type="button"
          aria-label={t("tasks:sprints.ganttAriaLabel", { name: sprint.name })}
          className={cn(
            "relative z-10 min-h-[44px] min-w-0 flex-1 overflow-hidden px-2 text-left sm:min-h-0 sm:px-2.5",
            editable
              ? "cursor-grab touch-manipulation active:cursor-grabbing"
              : "cursor-default",
          )}
          onPointerDown={handleMovePointerDown}
        >
          <div
            className={cn(
              "absolute inset-0 z-0 transition-colors",
              sprint.status === "active"
                ? "bg-primary/18 group-hover:bg-primary/24"
                : "bg-primary/12 group-hover:bg-primary/18",
            )}
          />
          <span
            className={cn(
              "relative z-10 block truncate",
              labelOutside && "sr-only",
            )}
          >
            {sprint.name}
          </span>
        </button>
        {showResizeHandles && (
          <button
            type="button"
            aria-label={t("tasks:gantt.resizeDue")}
            disabled={!endIsVisible}
            onPointerDown={handleResizeRightPointerDown}
            className={cn(
              "relative z-20 shrink-0 cursor-ew-resize touch-none border-l border-primary/15 bg-primary/8 hover:bg-primary/18",
              "min-h-[44px] w-6 sm:min-h-0 sm:w-2",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
            )}
          />
        )}
      </div>
      {labelOutside && (
        <span
          aria-hidden="true"
          style={{ gridColumn: `${lineEnd} / ${trackCount + 1}` }}
          className="min-w-0 truncate pl-1 text-xs font-medium text-foreground/80"
        >
          {sprint.name}
        </span>
      )}
    </div>
  );
}
