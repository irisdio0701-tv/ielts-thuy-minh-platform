import { PageHero } from "@/components/PageHero";
import { getEvidenceCenterView } from "@/modules/evidence/evidenceDb";

export default async function CommunityPage() {
  const view = await getEvidenceCenterView();

  return (
    <>
      <PageHero
        kicker="Stage 38"
        title="Community and peer review"
        description="Only approved and published community posts are shown. Moderation, abuse reporting, and teacher oversight remain mandatory before broad launch."
        aside={<p>Community spaces stay gated unless moderation is ready.</p>}
      />
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Approved posts</p>
        <h2>{view.communityPosts.length} visible discussions</h2>
        {view.communityPosts.length ? (
          <div className="grid grid-2">
            {view.communityPosts.map((post) => (
              <div className="card" key={post.id}>
                <span className="badge blue">{post.boardKey}</span>
                <h3>{post.title}</h3>
                <p>Moderation: {post.moderationStatus}</p>
              </div>
            ))}
          </div>
        ) : (
          <p>No approved community posts are visible yet. Draft or unmoderated posts are intentionally hidden.</p>
        )}
      </section>
    </>
  );
}
