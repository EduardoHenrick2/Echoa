export type LessonActivity = {
  code: string;
  skill: string;
  difficulty: number;
  title: string;
  introduction: string;
  question: string;
  audioText: string | null;
  practiceOnly: boolean;
};
