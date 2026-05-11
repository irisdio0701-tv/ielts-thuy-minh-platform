import { createOpenAIClient } from "./openaiClient";
import type { AIJsonInput, AIProvider, AIProviderResult, AITextInput } from "./types";
import { logAIUsage } from "./usage/aiUsageLogger";
import { getOpenAIConfig, validateOpenAIConfig } from "./validateOpenAIConfig";

function outputText(response: unknown) {
  const anyResponse = response as { output_text?: string; choices?: Array<{ message?: { content?: string } }>; usage?: unknown };
  return anyResponse.output_text || anyResponse.choices?.[0]?.message?.content || "";
}

function usageOf(response: unknown) {
  const usage = (response as { usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number; prompt_tokens?: number; completion_tokens?: number } }).usage;
  return {
    inputTokens: usage?.input_tokens ?? usage?.prompt_tokens,
    outputTokens: usage?.output_tokens ?? usage?.completion_tokens,
    totalTokens: usage?.total_tokens,
  };
}

export class OpenAIProvider implements AIProvider {
  validateConfig() {
    validateOpenAIConfig("test");
  }

  async generateText(input: AITextInput): Promise<AIProviderResult<string>> {
    const config = getOpenAIConfig();
    const model = input.model || config.defaultModel;
    const start = Date.now();
    try {
      const client = createOpenAIClient("test");
      const response = await client.responses.create({
        model,
        input: [input.system ? `System: ${input.system}` : "", input.prompt].filter(Boolean).join("\n\n"),
        max_output_tokens: input.maxOutputTokens,
      } as never);
      const latencyMs = Date.now() - start;
      const usage = usageOf(response);
      await logAIUsage({ userId: input.userId, feature: input.feature, model, status: "success", latencyMs, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, totalTokens: usage.totalTokens });
      return { data: outputText(response), model, provider: "openai", latencyMs, usage };
    } catch (error) {
      const latencyMs = Date.now() - start;
      await logAIUsage({ userId: input.userId, feature: input.feature, model, status: "error", latencyMs, errorMessage: error instanceof Error ? error.message : String(error) });
      throw error;
    }
  }

  async generateStructuredJson<T>(input: AIJsonInput): Promise<AIProviderResult<T>> {
    const result = await this.generateText({ ...input, prompt: `${input.prompt}\n\nReturn only valid JSON for schema: ${input.schemaName}. Do not include markdown fences.` });
    try {
      return { ...result, data: JSON.parse(result.data) as T };
    } catch {
      const jsonMatch = result.data.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("OpenAI response was not valid JSON.");
      return { ...result, data: JSON.parse(jsonMatch[0]) as T };
    }
  }

  generateFeedback(input: AITextInput) {
    return this.generateText(input);
  }
}
