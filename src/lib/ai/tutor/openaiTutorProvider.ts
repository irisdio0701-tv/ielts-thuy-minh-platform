import { OpenAIProvider } from "../openaiProvider";
import { validateOpenAIConfig } from "../validateOpenAIConfig";

export type TutorChatInput = {
  userId: string;
  studentMessage: string;
  questionId?: string;
  skillType?: string;
  targetExam?: "IELTS" | "PTE";
  targetScore?: string;
  language?: "vi" | "en";
};

export type TutorChatResult = {
  answer: string;
  keyPoints: string[];
  mistakes: string[];
  nextSteps: string[];
  recommendedPractice: string[];
  confidence: number;
};

export class OpenAITutorProvider {
  private readonly provider = new OpenAIProvider();

  async chatWithStudent(input: TutorChatInput): Promise<TutorChatResult> {
    const config = validateOpenAIConfig("teacher");
    return (await this.provider.generateStructuredJson<TutorChatResult>({
      userId: input.userId,
      feature: "ai_tutor_chat",
      model: config.defaultModel,
      schemaName: "TutorChatResult",
      system: "You are IELTS THÙY MINH AI Tutor: professional, encouraging, exam-focused, and precise. Support Vietnamese or English based on request.",
      prompt: `Target exam: ${input.targetExam || "IELTS"}\nSkill: ${input.skillType || "general"}\nTarget score: ${input.targetScore || "not specified"}\nQuestion ID: ${input.questionId || "not provided"}\nLanguage: ${input.language || "en"}\nStudent message: ${input.studentMessage}`,
    })).data;
  }

  explainMistake(input: TutorChatInput) {
    return this.chatWithStudent({ ...input, studentMessage: `Explain my mistake and how to fix it: ${input.studentMessage}` });
  }

  createStudyPlan(input: TutorChatInput) {
    return this.chatWithStudent({ ...input, studentMessage: `Create a concise study plan: ${input.studentMessage}` });
  }

  recommendNextPractice(input: TutorChatInput) {
    return this.chatWithStudent({ ...input, studentMessage: `Recommend my next practice: ${input.studentMessage}` });
  }
}
