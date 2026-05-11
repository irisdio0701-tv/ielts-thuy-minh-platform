import { PageHero } from "@/components/PageHero";
import { getEvidenceCenterView } from "@/modules/evidence/evidenceDb";

export default async function QuestsPage() {
  const view = await getEvidenceCenterView();
  const profile = view.gamification;

  return (
    <>
      <PageHero
        kicker="Stage 39"
        title="Practice quests and motivation"
        description="XP, levels, streaks, badges, and weekly missions are displayed from the learner gamification profile when records exist."
        aside={<p>Motivation should feel mature, fair, and protected by anti-cheat rules.</p>}
      />
      <section className="grid grid-3" style={{ marginTop: 18 }}>
        <div className="card"><p className="kicker">XP</p><h2>{profile?.xp ?? 0}</h2></div>
        <div className="card"><p className="kicker">Level</p><h2>{profile?.level ?? 1}</h2></div>
        <div className="card"><p className="kicker">Streak</p><h2>{profile?.streakDays ?? 0}</h2></div>
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Badges</p>
        <h2>{profile?.badges.length ?? 0} earned badges</h2>
        {profile ? <p>Last updated: {profile.updatedAt}</p> : <p>No gamification profile exists yet. Practice activity will create progress records once enabled.</p>}
      </section>
    </>
  );
}
