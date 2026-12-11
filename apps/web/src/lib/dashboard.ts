export type SkillName =
  | "Listening"
  | "Speaking"
  | "Reading"
  | "Writing"
  | "Grammar"
  | "Vocabulary";

export type PlanStatus = "Pending" | "Available" | "InProgress" | "Completed";

export function planStatusLabel(status: PlanStatus) {
  switch (status) {
    case "Available": return "Disponível";
    case "InProgress": return "Em andamento";
    case "Completed": return "Concluída";
    default: return "Pendente";
  }
}

export function planActivityHref(item: Pick<DashboardPlanItem, "id" | "activityCode" | "status">) {
  if (!item.activityCode || item.id.startsWith("demo-")) return null;
  if (item.status !== "Available" && item.status !== "InProgress") return null;
  return `/licoes/${encodeURIComponent(item.activityCode)}?planItemId=${encodeURIComponent(item.id)}`;
}

export interface DashboardSkill {
  skill: SkillName;
  value: number | null;
  confidence: number | null;
}

export interface DashboardPlanItem {
  id: string;
  position: number;
  title: string;
  detail: string;
  activityCode: string | null;
  durationMinutes: number;
  status: PlanStatus;
  startedAt: string | null;
  completedAt: string | null;
}

export interface DashboardData {
  isDemo: boolean;
  learner: {
    displayName: string;
    preferredUiLanguage: string;
    learningLanguage: string;
  };
  planDate: string;
  fluencyScore: number | null;
  fluencyConfidence: number | null;
  fluencyUpdatedAt: string | null;
  totalXp: number;
  gameLevel: number;
  streakDays: number;
  competencies: DashboardSkill[];
  dailyPlan: DashboardPlanItem[];
}

export function createDemoDashboard(): DashboardData {
  return {
    isDemo: true,
    learner: {
      displayName: "Gabriel",
      preferredUiLanguage: "pt-BR",
      learningLanguage: "en",
    },
    planDate: "demo",
    fluencyScore: 5.1,
    fluencyConfidence: 0.42,
    fluencyUpdatedAt: null,
    totalXp: 3420,
    gameLevel: 14,
    streakDays: 12,
    competencies: [
      { skill: "Listening", value: 6.4, confidence: 0.55 },
      { skill: "Speaking", value: 5.2, confidence: 0.55 },
      { skill: "Reading", value: 6.3, confidence: 0.55 },
      { skill: "Writing", value: 5.1, confidence: 0.55 },
      { skill: "Grammar", value: 5.5, confidence: 0.55 },
      { skill: "Vocabulary", value: 6.1, confidence: 0.55 },
    ],
    dailyPlan: [
      { id: "demo-1", position: 0, title: "Conversação", detail: "Simple Past", activityCode: "grammar-simple-past-01", durationMinutes: 10, status: "Available", startedAt: null, completedAt: null },
      { id: "demo-2", position: 1, title: "Vocabulário", detail: "Revisão", activityCode: null, durationMinutes: 10, status: "Pending", startedAt: null, completedAt: null },
      { id: "demo-3", position: 2, title: "Gramática", detail: "Passado Simples", activityCode: "grammar-simple-past-01", durationMinutes: 20, status: "Pending", startedAt: null, completedAt: null },
      { id: "demo-4", position: 3, title: "Leitura", detail: "Compreensão", activityCode: "reading-park-01", durationMinutes: 15, status: "Pending", startedAt: null, completedAt: null },
      { id: "demo-5", position: 4, title: "Exercício", detail: "Fixação", activityCode: null, durationMinutes: 5, status: "Pending", startedAt: null, completedAt: null },
    ],
  };
}
