export function assertServerOnly() {
  if (typeof window !== "undefined") {
    throw new Error("OpenAI provider can only be used on the server. Do not import it into client components.");
  }
}
