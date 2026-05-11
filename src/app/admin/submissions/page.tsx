import { PageHero } from "@/components/PageHero";
export default function AdminSubmissionsPage() { return <PageHero kicker="Submissions" title="Teacher review for Writing and Speaking." description="Teachers can review AI scoring, override scores, add feedback, and preserve audit logs." aside={<p>Teacher override should never erase original AI payload.</p>} />; }
