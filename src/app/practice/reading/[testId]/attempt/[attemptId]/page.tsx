import { notFound, redirect } from "next/navigation";
import { getServerUserId } from "@/lib/auth/serverRole";
import { getReadingAttemptPreSubmitDTO } from "@/modules/reading/readingAttemptPersistence";
import { ReadingAttemptClient } from "./ReadingAttemptClient";

export default async function ReadingAttemptPage({ params }: { params: { testId: string; attemptId: string } }) {
  const userId = getServerUserId();
  if (!userId) redirect(`/login?next=${encodeURIComponent(`/practice/reading/${params.testId}/attempt/${params.attemptId}`)}`);
  const result = await getReadingAttemptPreSubmitDTO({ userId, attemptId: params.attemptId });
  if (!result.ok) {
    if (result.code === "ATTEMPT_ALREADY_SUBMITTED") redirect(`/practice/reading/${params.testId}/review/${params.attemptId}`);
    notFound();
  }
  if (result.data.attempt.test.code !== params.testId) redirect(`/practice/reading/${encodeURIComponent(result.data.attempt.test.code)}/attempt/${params.attemptId}`);
  return <ReadingAttemptClient attempt={result.data.attempt} persistedAttempt={result.data.persistedAttempt} />;
}
