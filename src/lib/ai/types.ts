export type AITextInput = {
  userId: string;
  feature: string;
  prompt: string;
  system?: string;
  model?: string;
  maxOutputTokens?: number;
};

export type AIJsonInput = AITextInput & {
  schemaName: string;
};

export type AIProviderResult<T> = {
  data: T;
  model: string;
  provider: "openai";
  latencyMs: number;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
};

export interface AIProvider {
  validateConfig(): void;
  generateText(input: AITextInput): Promise<AIProviderResult<string>>;
  generateStructuredJson<T>(input: AIJsonInput): Promise<AIProviderResult<T>>;
  generateFeedback(input: AITextInput): Promise<AIProviderResult<string>>;
}
