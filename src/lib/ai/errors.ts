export class OpenAIConfigurationError extends Error {
  code = "openai_configuration_error";
}

export class AIRateLimitError extends Error {
  code = "ai_rate_limit_exceeded";
}

export class AIInputValidationError extends Error {
  code = "ai_input_validation_error";
}

export function toSafeAIError(error: unknown) {
  if (error instanceof OpenAIConfigurationError) return { code: error.code, message: error.message };
  if (error instanceof AIRateLimitError) return { code: error.code, message: error.message };
  if (error instanceof AIInputValidationError) return { code: error.code, message: error.message };
  if (error instanceof Error) return { code: "ai_provider_error", message: error.message };
  return { code: "ai_unknown_error", message: "AI provider failed unexpectedly." };
}
