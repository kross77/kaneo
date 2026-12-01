export type SprintStatus = "planned" | "active" | "completed";

export type Sprint = {
  id: string;
  projectId: string;
  name: string;
  status: SprintStatus;
  position: number;
  startDate: string;
  endDate: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export default Sprint;
