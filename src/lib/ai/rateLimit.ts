import { AIRateLimitError, AIInputValidationError } from "./errors";
import { getOpenAIConfig } from "./validateOpenAIConfig";

type Bucket = { count: number; resetAt: number };
const userDaily = new Map<string, Bucket>();
const ipHourly = new Map<string, Bucket>();

function checkBucket(map: Map<string, Bucket>, key: string, limit: number, windowMs: number, label: string) {
  if (!limit) return;
  const now = Date.now();
  const current = map.get(key);
  if (!current || current.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (current.count >= limit) throw new AIRateLimitError(`${label} rate limit exceeded.`);
  current.count += 1;
}

export function assertAIRequestAllowed(input: { userId: string; ip?: string | null; inputChars?: number; audioBytes?: number }) {
  const config = getOpenAIConfig();
  if ((input.inputChars ?? 0) > config.maxInputChars) throw new AIInputValidationError(`Input is too large. Maximum is ${config.maxInputChars} characters.`);
  if ((input.audioBytes ?? 0) > config.maxAudioMb * 1024 * 1024) throw new AIInputValidationError(`Audio file is too large. Maximum is ${config.maxAudioMb} MB.`);
  checkBucket(userDaily, input.userId, Number(process.env.AI_RATE_LIMIT_PER_USER_PER_DAY || "0"), 24 * 60 * 60 * 1000, "Per-user daily AI");
  if (input.ip) checkBucket(ipHourly, input.ip, Number(process.env.AI_RATE_LIMIT_PER_IP_PER_HOUR || "0"), 60 * 60 * 1000, "Per-IP hourly AI");
}
