import { PageHero } from "@/components/PageHero";
import { RecommendedLessonCards } from "@/components/BookCards";
export default function RecommendedLessonsPage() { return <><PageHero kicker="Recommended lessons" title="Lessons chosen from weakness tags and study plan." description="Every recommendation explains why it appears and links to practice after completion." aside={<p>Recommendation formula uses weakness match, skill match, target band, recent mistakes, study plan, and completion state.</p>} /><RecommendedLessonCards /></>; }
