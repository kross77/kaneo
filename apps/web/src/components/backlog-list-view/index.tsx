import {
  closestCorners,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  MouseSensor,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { snapCenterToCursor } from "@dnd-kit/modifiers";
import { format, parseISO } from "date-fns";
import { produce } from "immer";
import { Archive, Clock, Flag, Play, Square } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { priorityColorsTaskCard } from "@/constants/priority-colors";
import { useStartSprint } from "@/hooks/mutations/sprint/use-start-sprint";
import { useUpdateTask } from "@/hooks/mutations/task/use-update-task";
import { useUpdateTaskSprint } from "@/hooks/mutations/task/use-update-task-sprint";
import { useTaskViewShortcuts } from "@/components/project/task-view-keys/use-task-view-shortcuts";
import { useCollapsedSections } from "@/hooks/use-collapsed-sections";
import { cn } from "@/lib/cn";
import { toast } from "@/lib/toast";
import useBacklogBulkSelectionStore from "@/store/backlog-bulk-selection";
import useProjectStore from "@/store/project";
import type { ProjectWithTasks } from "@/types/project";
import type Sprint from "@/types/sprint";
import BacklogBulkToolbar from "../bulk-selection/backlog-bulk-toolbar";
import CreateTaskModal from "../shared/modals/create-task-modal";
import BacklogSection from "./backlog-section";
import { CompleteSprintDialog } from "./complete-sprint-dialog";

const PLANNED_SECTION = "planned";
const ARCHIVED_SECTION = "archived";

function sprintSectionId(sprintId: string) {
  return `sprint:${sprintId}`;
}

function parseSprintSectionId(sectionId: string): string | null {
  if (!sectionId.startsWith("sprint:")) return null;
  return sectionId.slice("sprint:".length);
}

function formatSprintRange(sprint: Sprint) {
  try {
    const start = format(parseISO(sprint.startDate), "MMM d");
    const end = format(parseISO(sprint.endDate), "MMM d");
    return `${start} – ${end}`;
  } catch {
    return "";
  }
}

type BacklogListViewProps = {
  project?: ProjectWithTasks;
  disableDragDrop?: boolean;
};

function BacklogListView({
  project,
  disableDragDrop = false,
}: BacklogListViewProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const { mutate: updateTask } = useUpdateTask();
  const { mutate: updateTaskSprint } = useUpdateTaskSprint();
  const { mutateAsync: startSprint, isPending: startingSprint } =
    useStartSprint();
  const setProject = useProjectStore((state) => state.setProject);
  const setAvailableTasks = useBacklogBulkSelectionStore(
    (state) => state.setAvailableTasks,
  );
  const clearFocus = useBacklogBulkSelectionStore((state) => state.clearFocus);
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  const { isExpanded, toggleSection, toggleAllSections } = useCollapsedSections(
    project?.id,
    "backlog",
  );
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [activeColumn, setActiveColumn] = useState<string | null>(null);
  const [createSprintId, setCreateSprintId] = useState<string | null>(null);
  const [completeSprint, setCompleteSprint] = useState<Sprint | null>(null);

  const openSprints = useMemo(
    () =>
      (project?.sprints ?? []).filter(
        (sprint) => sprint.status !== "completed",
      ),
    [project?.sprints],
  );
  const hasActiveSprint = openSprints.some(
    (sprint) => sprint.status === "active",
  );

  const plannedBySprint = useMemo(() => {
    const planned = project?.plannedTasks ?? [];
    const map = new Map<string | null, typeof planned>();
    map.set(null, []);
    for (const sprint of openSprints) {
      map.set(sprint.id, []);
    }
    for (const task of planned) {
      const key =
        task.sprintId && map.has(task.sprintId) ? task.sprintId : null;
      map.get(key)?.push(task);
    }
    return map;
  }, [project?.plannedTasks, openSprints]);

  useEffect(() => {
    if (project) {
      const visibleTaskIds: string[] = [];
      for (const sprint of openSprints) {
        const sectionId = sprintSectionId(sprint.id);
        if (isExpanded(sectionId)) {
          visibleTaskIds.push(
            ...(plannedBySprint.get(sprint.id) ?? []).map((task) => task.id),
          );
        }
      }
      if (isExpanded(PLANNED_SECTION)) {
        visibleTaskIds.push(
          ...(plannedBySprint.get(null) ?? []).map((task) => task.id),
        );
      }
      if (isExpanded(ARCHIVED_SECTION)) {
        visibleTaskIds.push(
          ...(project.archivedTasks || []).map((task) => task.id),
        );
      }
      setAvailableTasks(visibleTaskIds);
    }
  }, [project, openSprints, plannedBySprint, isExpanded, setAvailableTasks]);

  useEffect(() => {
    clearFocus();
  }, [clearFocus]);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: disableDragDrop ? 999999 : 8 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: disableDragDrop ? 999999 : 200,
        tolerance: 8,
      },
    }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id);
  };

  const resolveSectionForTaskId = useCallback(
    (taskId: string) => {
      const planned = project?.plannedTasks ?? [];
      const archived = project?.archivedTasks ?? [];
      const plannedTask = planned.find((task) => task.id === taskId);
      if (plannedTask) {
        if (
          plannedTask.sprintId &&
          openSprints.some((sprint) => sprint.id === plannedTask.sprintId)
        ) {
          return sprintSectionId(plannedTask.sprintId);
        }
        return PLANNED_SECTION;
      }
      if (archived.some((task) => task.id === taskId)) {
        return ARCHIVED_SECTION;
      }
      return null;
    },
    [project, openSprints],
  );

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;
    if (!over || !activeId) {
      setOverColumnId(null);
      return;
    }

    const overId = over.id.toString();
    if (
      overId === PLANNED_SECTION ||
      overId === ARCHIVED_SECTION ||
      overId.startsWith("sprint:")
    ) {
      setOverColumnId(overId);
      return;
    }

    setOverColumnId(resolveSectionForTaskId(overId));
  };

  const moveTask = (activeTaskId: string, overId: string) => {
    if (!project) return;

    const plannedTasks = project.plannedTasks || [];
    const archivedTasks = project.archivedTasks || [];
    const activeTask = [...plannedTasks, ...archivedTasks].find(
      (task) => task.id === activeTaskId,
    );

    if (!activeTask) return;

    let targetSection = overId;
    if (
      overId !== PLANNED_SECTION &&
      overId !== ARCHIVED_SECTION &&
      !overId.startsWith("sprint:")
    ) {
      const resolved = resolveSectionForTaskId(overId);
      if (!resolved) return;
      targetSection = resolved;
    }

    const sourceSection = resolveSectionForTaskId(activeTaskId);
    if (!sourceSection) return;

    const targetSprintId = parseSprintSectionId(targetSection);
    const isTargetSprintOrPlanned =
      targetSection === PLANNED_SECTION || targetSprintId != null;
    const isSourceSprintOrPlanned =
      sourceSection === PLANNED_SECTION ||
      parseSprintSectionId(sourceSection) != null;

    // Assigning between sprints / unassigned planned only changes sprintId.
    if (
      activeTask.status === "planned" &&
      isSourceSprintOrPlanned &&
      isTargetSprintOrPlanned
    ) {
      const nextSprintId = targetSprintId;
      if ((activeTask.sprintId ?? null) === nextSprintId) {
        return;
      }

      const updatedProject = produce(project, (draft) => {
        const task = draft.plannedTasks?.find(
          (item) => item.id === activeTaskId,
        );
        if (task) task.sprintId = nextSprintId;
      });
      setProject(updatedProject);
      updateTaskSprint({
        taskId: activeTaskId,
        projectId: project.id,
        sprintId: nextSprintId,
      });
      return;
    }

    // Status moves between planned/archived buckets (legacy backlog behavior).
    if (
      (targetSection !== PLANNED_SECTION &&
        targetSection !== ARCHIVED_SECTION) ||
      (sourceSection !== PLANNED_SECTION &&
        sourceSection !== ARCHIVED_SECTION &&
        !parseSprintSectionId(sourceSection))
    ) {
      return;
    }

    const normalizedTarget =
      targetSection === ARCHIVED_SECTION ? ARCHIVED_SECTION : PLANNED_SECTION;
    const normalizedSource =
      activeTask.status === "archived" ? ARCHIVED_SECTION : PLANNED_SECTION;

    const updatedProject = produce(project, (draft) => {
      const sourceList =
        normalizedSource === PLANNED_SECTION
          ? draft.plannedTasks || []
          : draft.archivedTasks || [];

      const sourceTaskIndex = sourceList.findIndex(
        (task) => task.id === activeTaskId,
      );
      const task = sourceList[sourceTaskIndex];
      if (!task) return;

      if (normalizedSource === PLANNED_SECTION) {
        draft.plannedTasks =
          draft.plannedTasks?.filter((item) => item.id !== activeTaskId) || [];
      } else {
        draft.archivedTasks =
          draft.archivedTasks?.filter((item) => item.id !== activeTaskId) || [];
      }

      if (normalizedSource === normalizedTarget) {
        return;
      }

      task.status = normalizedTarget;
      if (normalizedTarget === PLANNED_SECTION) {
        task.sprintId = null;
        draft.plannedTasks = [...(draft.plannedTasks || []), task];
      } else {
        draft.archivedTasks = [...(draft.archivedTasks || []), task];
      }

      updateTask({
        ...task,
        status: normalizedTarget,
        sprintId: normalizedTarget === PLANNED_SECTION ? null : task.sprintId,
      });
    });

    setProject(updatedProject);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    setOverColumnId(null);
    if (over) moveTask(active.id.toString(), over.id.toString());
  };

  const allSectionIds = useMemo(
    () => [
      ...openSprints.map((sprint) => sprintSectionId(sprint.id)),
      PLANNED_SECTION,
      ARCHIVED_SECTION,
    ],
    [openSprints],
  );

  useTaskViewShortcuts({
    layout: "list",
    selection: useBacklogBulkSelectionStore,
    getGroups: () => [
      ...openSprints.map((sprint) => ({
        id: sprintSectionId(sprint.id),
        taskIds: (plannedBySprint.get(sprint.id) ?? []).map((task) => task.id),
        collapsed: !isExpanded(sprintSectionId(sprint.id)),
      })),
      {
        id: PLANNED_SECTION,
        taskIds: (plannedBySprint.get(null) ?? []).map((task) => task.id),
        collapsed: !isExpanded(PLANNED_SECTION),
      },
      {
        id: ARCHIVED_SECTION,
        taskIds: (project?.archivedTasks ?? []).map((task) => task.id),
        collapsed: !isExpanded(ARCHIVED_SECTION),
      },
    ],
    project,
    enabled: activeId === null,
    canMove: !disableDragDrop,
    onMove: moveTask,
    onToggleGroup: toggleSection,
    onToggleAllGroups: () => toggleAllSections(allSectionIds),
  });

  const openPlannedTaskModal = useCallback((sprintId?: string | null) => {
    setIsTaskModalOpen(true);
    setActiveColumn("planned");
    setCreateSprintId(sprintId ?? null);
  }, []);

  if (!project) {
    return null;
  }

  const archivedTasks = project.archivedTasks || [];
  const activeTask =
    project.plannedTasks.find((task) => task.id === activeId) ||
    project.archivedTasks.find((task) => task.id === activeId);

  return (
    <DndContext
      sensors={sensors}
      accessibility={{
        screenReaderInstructions: {
          draggable: t("tasks:board.keyboardInstructions"),
        },
      }}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      modifiers={[snapCenterToCursor]}
    >
      <div className="w-full h-full overflow-auto bg-muted/20">
        <div className="divide-y divide-border/50">
          {openSprints.map((sprint) => {
            const sectionId = sprintSectionId(sprint.id);
            return (
              <BacklogSection
                key={sprint.id}
                sectionId={sectionId}
                title={sprint.name}
                icon={Clock}
                tasks={plannedBySprint.get(sprint.id) ?? []}
                isExpanded={isExpanded(sectionId)}
                showDropIndicator={
                  activeId !== null && overColumnId === sectionId
                }
                onToggle={toggleSection}
                onAddTask={() => openPlannedTaskModal(sprint.id)}
                subtitle={formatSprintRange(sprint)}
                badge={
                  sprint.status === "active" ? (
                    <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      {t("tasks:sprints.activeBadge")}
                    </span>
                  ) : null
                }
                actions={
                  <>
                    {sprint.status === "planned" && !hasActiveSprint ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={startingSprint}
                        aria-label={t("tasks:sprints.start")}
                        title={t("tasks:sprints.start")}
                        onClick={() => {
                          void (async () => {
                            try {
                              await startSprint({
                                id: sprint.id,
                                projectId: project.id,
                              });
                              toast.success(t("tasks:sprints.startSuccess"));
                            } catch (error) {
                              toast.error(
                                error instanceof Error
                                  ? error.message
                                  : t("tasks:sprints.startError"),
                              );
                            }
                          })();
                        }}
                      >
                        <Play className="size-3.5" />
                      </Button>
                    ) : null}
                    {sprint.status === "active" ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("tasks:sprints.complete")}
                        title={t("tasks:sprints.complete")}
                        onClick={() => setCompleteSprint(sprint)}
                      >
                        <Square className="size-3.5" />
                      </Button>
                    ) : null}
                  </>
                }
              />
            );
          })}

          <BacklogSection
            sectionId={PLANNED_SECTION}
            title={t("tasks:backlog.sections.planned")}
            icon={Clock}
            tasks={plannedBySprint.get(null) ?? []}
            isExpanded={isExpanded(PLANNED_SECTION)}
            showDropIndicator={
              activeId !== null && overColumnId === PLANNED_SECTION
            }
            onToggle={toggleSection}
            onAddTask={() => openPlannedTaskModal(null)}
          />

          <BacklogSection
            sectionId={ARCHIVED_SECTION}
            title={t("tasks:backlog.sections.archived")}
            icon={Archive}
            tasks={archivedTasks}
            isExpanded={isExpanded(ARCHIVED_SECTION)}
            showDropIndicator={
              activeId !== null && overColumnId === ARCHIVED_SECTION
            }
            onToggle={toggleSection}
          />
        </div>
      </div>

      <DragOverlay dropAnimation={reduceMotion ? null : undefined}>
        {activeTask && (
          <div className="bg-card border border-border rounded-lg shadow-lg p-2 max-w-[200px] cursor-grabbing">
            <div className="flex items-center gap-2">
              <div className="flex-shrink-0">
                <Flag
                  className={cn(
                    "w-3 h-3",
                    priorityColorsTaskCard[
                      activeTask.priority as keyof typeof priorityColorsTaskCard
                    ],
                  )}
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {project?.slug}-{activeTask.number}
                  </span>
                  <span className="text-xs text-foreground truncate">
                    {activeTask.title}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </DragOverlay>

      <CreateTaskModal
        open={isTaskModalOpen}
        projectId={project?.id}
        onClose={() => setIsTaskModalOpen(false)}
        status={activeColumn ?? "planned"}
        sprintId={createSprintId}
      />

      <CompleteSprintDialog
        open={completeSprint != null}
        onOpenChange={(open) => {
          if (!open) setCompleteSprint(null);
        }}
        sprint={completeSprint}
        destinations={openSprints.filter(
          (sprint) => sprint.id !== completeSprint?.id,
        )}
      />

      <BacklogBulkToolbar />
    </DndContext>
  );
}

export default BacklogListView;
