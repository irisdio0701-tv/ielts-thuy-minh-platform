import { OpenAIProvider } from "../openaiProvider";
import { validateOpenAIConfig } from "../validateOpenAIConfig";
import type { AIScoringProvider, ObjectiveExplanationInput, SpeakingScoringInput, SpeakingScoringResult, WritingScoringInput, WritingScoringResult } from "./types";

export class OpenAIScoringProvider implements AIScoringProvider {
  private readonly provider = new OpenAIProvider();

  async scoreWriting(input: WritingScoringInput): Promise<WritingScoringResult> {
    const config = validateOpenAIConfig("scoring");
    return (await this.provider.generateStructuredJson<WritingScoringResult>({
      userId: input.userId,
      feature: "writing_scoring",
      model: config.scoringModel,
      schemaName: "WritingScoringResult",
      system: "You are a strict but constructive IELTS/PTE writing examiner. Return calibrated estimated scores, not official test results.",
      prompt: `Score this ${input.targetExam || "IELTS"} writing response. Use exam criteria. Detect off-topic, under-length, copied or memorised content.\nTask type: ${input.taskType}\nPrompt: ${input.prompt}\nResponse:\n${input.responseText}`,
    })).data;
  }

  async scoreSpeaking(input: SpeakingScoringInput): Promise<SpeakingScoringResult> {
    const config = validateOpenAIConfig("scoring");
    return (await this.provider.generateStructuredJson<SpeakingScoringResult>({
      userId: input.userId,
      feature: "speaking_scoring",
      model: config.scoringModel,
      schemaName: "SpeakingScoringResult",
      system: "You are a strict but constructive IELTS/PTE speaking examiner. Use transcript-based evidence and label pronunciation confidence carefully.",
      prompt: `Score this ${input.targetExam || "IELTS"} speaking answer. This is an estimated AI score, not an official score.\nQuestion: ${input.questionText}\nDuration seconds: ${input.durationSeconds ?? "unknown"}\nTranscript:\n${input.transcript}`,
    })).data;
  }

  async explainAnswer(input: ObjectiveExplanationInput) {
    const config = validateOpenAIConfig("teacher");
    return (await this.provider.generateStructuredJson<{ explanation: string; nextSteps: string[]; confidence: number }>({
      userId: input.userId,
      feature: "objective_answer_explanation",
      model: config.defaultModel,
      schemaName: "ObjectiveAnswerExplanation",
      system: "Explain IELTS/PTE objective answers. Never override deterministic answer keys when they exist.",
      prompt: `Skill: ${input.skillType}\nQuestion: ${input.question}\nCorrect answer: ${input.correctAnswer}\nStudent answer: ${input.studentAnswer || "not provided"}\nEvidence:\n${input.passageOrTranscript || "not provided"}`,
    })).data;
  }
}
