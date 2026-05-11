import { PageHero } from "@/components/PageHero";

export default function NewBookPage() {
  return (
    <>
      <PageHero
        kicker="Create book"
        title="Draft a new IELTS book."
        description="Book creation stores metadata, skill focus, target band range, module type, level, and draft publication status."
        aside={<p>Publishing requires validation and review.</p>}
      />
      <section className="card">
        <form action="/api/admin/books" method="post">
          <div className="grid grid-2">
            <label className="friendly-field">
              <span>Book title</span>
              <input name="title" required placeholder="IELTS Writing Task 2 Mastery" />
            </label>
            <label className="friendly-field">
              <span>Subtitle</span>
              <input name="subtitle" placeholder="Academic essay planning, language, and feedback drills" />
            </label>
            <label className="friendly-field">
              <span>Skill focus</span>
              <select name="skillFocus" defaultValue="writing">
                <option value="writing">Writing</option>
                <option value="speaking">Speaking</option>
                <option value="reading">Reading</option>
                <option value="listening">Listening</option>
              </select>
            </label>
            <label className="friendly-field">
              <span>Level</span>
              <select name="level" defaultValue="intermediate">
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </label>
            <label className="friendly-field">
              <span>Module type</span>
              <select name="moduleType" defaultValue="both">
                <option value="both">Academic and General Training</option>
                <option value="academic">Academic</option>
                <option value="general_training">General Training</option>
              </select>
            </label>
            <label className="friendly-field">
              <span>Cover image URL</span>
              <input name="coverImageUrl" placeholder="https://cdn.example.com/books/cover.png" />
            </label>
          </div>
          <label className="friendly-field" style={{ marginTop: 18 }}>
            <span>Description</span>
            <textarea name="description" placeholder="Describe the learning outcome, target band, lesson structure, and review workflow." />
          </label>
          <div className="btn-row">
            <button className="button" type="submit">Save Draft</button>
            <a className="button secondary" href="/admin/books">Back to Book Library</a>
          </div>
        </form>
      </section>
    </>
  );
}
