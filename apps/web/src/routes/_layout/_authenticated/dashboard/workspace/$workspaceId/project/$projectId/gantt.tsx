import { createFileRoute } from "@tanstack/react-router";
import { addDays, format, isSameMonth, isToday, isWeekend } from "date-fns";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import ProjectLayout from "@/components/common/project-layout";
import { GanttSprintBar } from "@/components/gantt/gantt-sprint-bar";
import {
  buildGanttTimeline,
  GANTT_WINDOW_DAYS,
  parseTaskDate,
} from "@/components/gantt/timeline";
import PageTitle from "@/components/page-title";
import { DisplaySection } from "@/components/project/display/display-section";
import { WeekStartControl } from "@/components/project/display/week-start-control";
import { ProjectToolbar } from "@/components/project/toolbar/project-toolbar";
import { TaskCount } from "@/components/project/toolbar/task-count";
import { useProjectTaskView } from "@/components/project/toolbar/use-project-task-view";
import { LayoutSwitch } from "@/components/project/views/layout-switch";
import { Button } from "@/components/ui/button";
import { useGetTasks } from "@/hooks/queries/task/use-get-tasks";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/cn";
import { useUserPreferencesStore } from "@/store/user-preferences";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/project/$projectId/gantt",
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();
  const { projectId, workspaceId } = Route.useParams();
  const { data: project } = useGetTasks(projectId);
  const weekStartsOn = useUserPreferencesStore((state) => state.weekStartsOn);
  const view = useProjectTaskView({
    project,
    projectId,
    workspaceId,
    scope: "schedule",
  });
  const [windowStart, setWindowStart] = useState<{
    projectId: string;
    date: Date;
  } | null>(null);
  const requestedStart =
    windowStart && windowStart.projectId === projectId
      ? windowStart.date
      : null;
  const showDate = (date: Date) => setWindowStart({ projectId, date });
  const isMobile = useIsMobile();
  const [isSprintRailOpen, setIsSprintRailOpen] = useState(false);

  const dayColumnWidthRem = isMobile ? 3.125 : 2.75;
  const sprintColumnWidthRem = isMobile ? 12 : 14;
  const showSprintRail = !isMobile || isSprintRailOpen;
  const timelineTrackRef = useRef<HTMLDivElement>(null);
  const [pixelsPerDay, setPixelsPerDay] = useState(44);
  const todayCellRef = useRef<HTMLDivElement>(null);
  const hasCenteredOnTodayRef = useRef(false);
  const previousProjectIdRef = useRef(projectId);
  if (previousProjectIdRef.current !== projectId) {
    previousProjectIdRef.current = projectId;
    hasCenteredOnTodayRef.current = false;
  }

  useEffect(() => {
    if (!isMobile) {
      setIsSprintRailOpen(true);
      return;
    }
    setIsSprintRailOpen(false);
  }, [isMobile]);

  const scheduledSprints = useMemo(() => {
    return (project?.sprints ?? [])
      .map((sprint) => {
        const parsedStart = parseTaskDate(sprint.startDate);
        const parsedEnd = parseTaskDate(sprint.endDate);
        if (!parsedStart || !parsedEnd) return null;
        const start = parsedStart <= parsedEnd ? parsedStart : parsedEnd;
        const end = parsedEnd >= parsedStart ? parsedEnd : parsedStart;
        return {
          ...sprint,
          scheduleStart: start,
          scheduleEnd: end,
        };
      })
      .filter((sprint): sprint is NonNullable<typeof sprint> => sprint !== null)
      .sort(
        (left, right) =>
          left.scheduleStart.getTime() - right.scheduleStart.getTime(),
      );
  }, [project?.sprints]);

  const timeline = useMemo(
    () =>
      buildGanttTimeline(
        scheduledSprints,
        weekStartsOn,
        dayColumnWidthRem,
        requestedStart,
      ),
    [scheduledSprints, weekStartsOn, dayColumnWidthRem, requestedStart],
  );

  const todayInRange = useMemo(
    () => timeline?.days.some((day) => isToday(day)) ?? false,
    [timeline],
  );

  const scrollPaddingLeftRem = showSprintRail
    ? isMobile
      ? sprintColumnWidthRem
      : 20
    : 0;

  const scrollToToday = useCallback((behavior: ScrollBehavior = "smooth") => {
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    todayCellRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : behavior,
      inline: "center",
      block: "nearest",
    });
  }, []);

  useLayoutEffect(() => {
    const element = timelineTrackRef.current;
    if (!element || !timeline) return;

    const update = () => {
      const count = timeline.days.length;
      if (count <= 0) return;
      setPixelsPerDay(element.clientWidth / count);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [timeline]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- projectId forces re-run on project switch
  useLayoutEffect(() => {
    if (
      hasCenteredOnTodayRef.current ||
      !todayInRange ||
      scheduledSprints.length === 0 ||
      !todayCellRef.current
    )
      return;
    hasCenteredOnTodayRef.current = true;
    scrollToToday("auto");
  }, [todayInRange, scrollToToday, projectId, scheduledSprints.length]);

  return (
    <ProjectLayout
      projectId={projectId}
      workspaceId={workspaceId}
      activeView="gantt"
      toolbar={
        <ProjectToolbar
          view={view}
          display={
            <>
              <DisplaySection>
                <LayoutSwitch
                  workspaceId={workspaceId}
                  projectId={projectId}
                  currentRoute="gantt"
                  currentView="gantt"
                />
              </DisplaySection>
              <DisplaySection>
                <WeekStartControl />
              </DisplaySection>
            </>
          }
        />
      }
      summary={
        <TaskCount
          shown={scheduledSprints.length}
          total={scheduledSprints.length}
        />
      }
    >
      <PageTitle
        title={
          project
            ? t("tasks:gantt.pageTitle", { name: project.name })
            : undefined
        }
      />
      <div className="flex h-full min-h-0 flex-col bg-background">
        <div className="border-b border-border/80 px-3 py-2 sm:px-4">
          <h1 className="sr-only">{t("tasks:gantt.title")}</h1>
          <div className="flex flex-wrap items-center gap-2">
            {timeline && (
              <>
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label={t("tasks:gantt.previousPeriod")}
                  disabled={!timeline.hasPrevious}
                  onClick={() =>
                    showDate(addDays(timeline.rangeStart, -GANTT_WINDOW_DAYS))
                  }
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <input
                  type="date"
                  aria-label={t("tasks:gantt.periodStart")}
                  className="h-9 min-w-0 rounded-md border border-border bg-background px-2 text-base sm:h-8 sm:text-sm"
                  min={format(timeline.minimumStart, "yyyy-MM-dd")}
                  max={format(timeline.maximumStart, "yyyy-MM-dd")}
                  value={format(timeline.rangeStart, "yyyy-MM-dd")}
                  onChange={(event) => {
                    const date = parseTaskDate(event.target.value);
                    if (date) showDate(date);
                  }}
                />
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  – {format(timeline.rangeEnd, "MMM d, yyyy")}
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label={t("tasks:gantt.nextPeriod")}
                  disabled={!timeline.hasNext}
                  onClick={() =>
                    showDate(addDays(timeline.rangeStart, GANTT_WINDOW_DAYS))
                  }
                >
                  <ChevronRight className="size-4" />
                </Button>
              </>
            )}

            <Button
              variant="outline"
              size="xs"
              className="h-9 touch-manipulation sm:h-auto"
              aria-label={t("tasks:gantt.jumpToToday")}
              onClick={() => scrollToToday()}
              disabled={!todayInRange || scheduledSprints.length === 0}
            >
              <Calendar className="size-3.5" />
              <span className="hidden sm:inline">
                {t("tasks:gantt.jumpToToday")}
              </span>
            </Button>

            <Button
              variant="outline"
              size="xs"
              className="h-9 touch-manipulation sm:hidden"
              aria-pressed={showSprintRail}
              onClick={() => setIsSprintRailOpen((current) => !current)}
            >
              {showSprintRail ? (
                <ChevronLeft className="size-3.5" />
              ) : (
                <ChevronRight className="size-3.5" />
              )}
              {showSprintRail
                ? t("tasks:sprints.hideRail")
                : t("tasks:sprints.showRail")}
            </Button>
          </div>
        </div>

        {!timeline || scheduledSprints.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-6">
            <div className="max-w-sm text-center">
              <h2 className="text-sm font-semibold text-foreground">
                {t("tasks:sprints.ganttEmpty")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("tasks:sprints.ganttEmptySubtitle")}
              </p>
            </div>
          </div>
        ) : (
          <div
            data-testid="gantt-scroll-container"
            className="min-h-0 flex-1 overflow-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]"
            style={{ scrollPaddingLeft: `${scrollPaddingLeftRem}rem` }}
          >
            <div className="relative min-w-max touch-pan-x touch-pan-y">
              <div className="sticky top-0 z-20 flex border-b border-border bg-background/95 backdrop-blur">
                {showSprintRail ? (
                  <div
                    className="sticky left-0 z-30 shrink-0 border-r border-border bg-background px-2 py-2.5 sm:w-80 sm:px-4 sm:py-3"
                    style={{
                      width: isMobile
                        ? `${sprintColumnWidthRem}rem`
                        : undefined,
                    }}
                  >
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      {t("tasks:sprints.ganttHeader")}
                    </p>
                  </div>
                ) : null}
                <div
                  className="grid shrink-0"
                  style={{
                    gridTemplateColumns: timeline.gridTemplateColumns,
                    minWidth: `${timeline.timelineMinWidthRem}rem`,
                  }}
                >
                  {timeline.days.map((day, index) => {
                    const showMonth =
                      index === 0 ||
                      !isSameMonth(day, timeline.days[index - 1] ?? day);
                    const isCurrentDay = isToday(day);

                    return (
                      <div
                        key={day.toISOString()}
                        ref={isCurrentDay ? todayCellRef : undefined}
                        className={cn(
                          "border-r border-border/70 px-0.5 py-2 text-center sm:px-1",
                          isWeekend(day) && "bg-muted/25",
                        )}
                      >
                        <div className="h-4 text-[10px] font-medium text-muted-foreground">
                          {showMonth ? format(day, "MMM") : ""}
                        </div>
                        <div
                          className={cn(
                            "mx-auto flex size-6 items-center justify-center rounded-full text-xs font-medium",
                            isCurrentDay &&
                              "bg-primary text-primary-foreground",
                          )}
                        >
                          {format(day, "d")}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="relative">
                <div
                  ref={timelineTrackRef}
                  className="absolute inset-y-0 z-0 grid"
                  style={{
                    left: showSprintRail
                      ? isMobile
                        ? `${sprintColumnWidthRem}rem`
                        : "20rem"
                      : "0rem",
                    gridTemplateColumns: timeline.gridTemplateColumns,
                    width: `${timeline.timelineMinWidthRem}rem`,
                  }}
                >
                  {timeline.days.map((day) => (
                    <div
                      key={`bg-line-${day.toISOString()}`}
                      className={cn(
                        "h-full min-h-0 border-r border-border/60",
                        isWeekend(day) && "bg-muted/25",
                      )}
                    />
                  ))}
                </div>

                <div className="relative z-10 flex flex-col">
                  {scheduledSprints.map((sprint) => (
                    <div
                      key={sprint.id}
                      className="grid items-stretch border-b border-border/70"
                      style={{
                        gridTemplateColumns: showSprintRail
                          ? isMobile
                            ? `${sprintColumnWidthRem}rem max-content`
                            : "20rem max-content"
                          : "max-content",
                      }}
                    >
                      {showSprintRail ? (
                        <div className="sticky left-0 z-[11] h-full border-r border-border bg-background">
                          <div className="flex min-h-[44px] w-full min-w-0 flex-col items-start justify-center gap-0.5 px-2 py-2 text-left sm:min-h-0 sm:px-3 sm:py-1.5">
                            <div className="flex w-full items-center gap-1.5">
                              <span className="max-w-[7rem] truncate rounded-full bg-secondary px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-secondary-foreground sm:max-w-none">
                                {t(`tasks:sprints.status.${sprint.status}`)}
                              </span>
                            </div>
                            <p className="w-full line-clamp-1 text-xs font-medium leading-tight text-foreground">
                              {sprint.name}
                            </p>
                            <p className="w-full truncate text-[11px] leading-tight text-muted-foreground">
                              {format(sprint.scheduleStart, "MMM d, yyyy")} -{" "}
                              {format(sprint.scheduleEnd, "MMM d, yyyy")}
                            </p>
                          </div>
                          {(sprint.scheduleEnd < timeline.rangeStart ||
                            sprint.scheduleStart > timeline.rangeEnd) && (
                            <button
                              type="button"
                              className="px-3 pb-2 text-xs text-primary underline"
                              onClick={() =>
                                showDate(addDays(sprint.scheduleStart, -7))
                              }
                            >
                              {t("tasks:sprints.showDates")}
                            </button>
                          )}
                        </div>
                      ) : null}

                      <div
                        className="relative min-h-11 shrink-0 select-none"
                        style={{
                          minWidth: `${timeline.timelineMinWidthRem}rem`,
                        }}
                      >
                        <GanttSprintBar
                          sprint={sprint}
                          timeline={timeline}
                          pixelsPerDay={pixelsPerDay}
                          isMobile={isMobile}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProjectLayout>
  );
}
