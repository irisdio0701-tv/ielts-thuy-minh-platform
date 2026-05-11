export type WritingScoringInput = {
  userId: string;
  taskType: string;
  prompt: string;
  responseText: string;
  targetExam?: "IELTS" | "PTE";
};

export type SpeakingScoringInput = {
  userId: string;
  questionText: string;
  transcript: string;
  durationSeconds?: number;
  targetExam?: "IELTS" | "PTE";
};

export type ObjectiveExplanationInput = {
  userId: string;
  skillType: "reading" | "listening";
  question: string;
  correctAnswer: string;
  studentAnswer?: string;
  passageOrTranscript?: string;
};

export type WritingScoringResult = {
  overallScore: number;
  subScores: {
    taskResponseOrContent: number;
    coherenceCohesion: number;
    lexicalResource: number;
    grammar: number;
    form: number;
    spelling: number;
  };
  estimatedBandOrPteScore: string;
  feedback: string[];
  sentenceCorrections: Array<{ original: string; corrected: string; explanation: string }>;
  highImpactFixes: string[];
  improvedSample: string;
  offTopicRisk: number;
  wordCount: number;
  confidence: number;
};

export type SpeakingScoringResult = {
  overallScore: number;
  subScores: {
    content: number;
    pronunciation: number;
    fluency: number;
    grammar: number;
    vocabulary: number;
  };
  transcript: string;
  strengths: string[];
  weaknesses: string[];
  actionableFeedback: string[];
  estimatedBandOrPteScore: string;
  confidence: number;
  flags: {
    tooShort: boolean;
    offTopic: boolean;
    lowAudioQuality: boolean;
    possibleMemorizedAnswer: boolean;
  };
};

export interface AIScoringProvider {
  scoreWriting(input: WritingScoringInput): Promise<WritingScoringResult>;
  scoreSpeaking(input: SpeakingScoringInput): Promise<SpeakingScoringResult>;
  explainAnswer(input: ObjectiveExplanationInput): Promise<{ explanation: string; nextSteps: string[]; confidence: number }>;
}
