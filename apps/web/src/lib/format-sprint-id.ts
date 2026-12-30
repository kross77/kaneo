export function formatSprintId(
  projectSlug: string | null | undefined,
  sprintNumber: number | null | undefined,
) {
  if (!projectSlug || sprintNumber == null) return null;
  return `S-${projectSlug}-${sprintNumber}`;
}

export function formatTaskIdentifier(
  projectSlug: string | null | undefined,
  taskNumber: number | null | undefined,
  sprintNumber?: number | null,
) {
  if (taskNumber == null) return "";
  const ticket = projectSlug
    ? `${projectSlug}-${taskNumber}`
    : `#${taskNumber}`;
  const sprintId = formatSprintId(projectSlug, sprintNumber);
  return sprintId ? `${sprintId} · ${ticket}` : ticket;
}
