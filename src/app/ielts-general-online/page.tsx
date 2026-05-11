const features = [
  {
    icon: "K",
    color: "blue",
    title: "IELTS General Exam Preparation Materials",
    detail: "Practice packs for Reading, Writing, Listening, and Speaking with IELTS General-style answer guidance.",
  },
  {
    icon: "B",
    color: "cyan",
    title: "IELTS Band Score Calculator",
    detail: "Estimate band outcomes from practice attempts and see what skill needs attention next.",
  },
  {
    icon: "Q",
    color: "coral",
    title: "IELTS Practice Questions and Answers",
    detail: "Question bank access with answer keys, explanations, and direct practice buttons.",
  },
  {
    icon: "L",
    color: "teal",
    title: "IELTS Live Classes",
    detail: "Schedule group lessons, teacher review sessions, and speaking practice classes.",
  },
  {
    icon: "M",
    color: "purple",
    title: "IELTS Full Mock Tests",
    detail: "Timed mock tests for General Training with feedback and completion tracking.",
  },
  {
    icon: "F",
    color: "orange",
    title: "IELTS Speaking & Writing Feedback",
    detail: "Teacher-style feedback for fluency, coherence, grammar, vocabulary, and task response.",
  },
  {
    icon: "T",
    color: "violet",
    title: "IELTS Training with Expert Tutoring and Coaching",
    detail: "Guided study plans, coaching checkpoints, and personalized improvement targets.",
  },
  {
    icon: "V",
    color: "green",
    title: "Recorded Live Class and Grammar Lesson Video Library",
    detail: "Replay lessons and grammar explanations whenever students need revision.",
  },
  {
    icon: "G",
    color: "blue",
    title: "Grammar Lesson Video Library",
    detail: "Short grammar lessons connected to IELTS General writing and speaking needs.",
  },
  {
    icon: "S",
    color: "coral",
    title: "IELTS Progress Support",
    detail: "Clear goals, transparent evidence, and weekly progress checks to keep students on track.",
  },
];

const packages = [
  {
    name: "Express",
    color: "coral",
    access: "90 days",
    description: "Full course with lessons, practice activities and live classes.",
  },
  {
    name: "Express+",
    color: "cyan",
    access: "90 days",
    description: "Everything in Express plus a teacher graded mock test.",
  },
  {
    name: "Bronze",
    color: "blue",
    access: "180 days",
    description: "Boost speaking and writing scores with assessments and a tutorial.",
  },
  {
    name: "Silver",
    color: "violet",
    access: "270 days",
    description: "Our most popular package with more assessments and tutorials.",
    popular: true,
  },
  {
    name: "Gold",
    color: "orange",
    access: "365 days",
    description: "A premium package designed to support steady progress toward your target score.",
  },
];

const comparisonRows = [
  { label: "Progress Support", values: ["-", "-", "check", "check", "check"] },
  { label: "Access Length", values: ["90 days", "90 days", "180 days", "270 days", "365 days"] },
  { section: "Study Materials" },
  { label: "Score Calculator", values: ["check", "check", "check", "check", "check"] },
  { label: "Study Pathway", values: ["check", "check", "check", "check", "check"] },
  { label: "Overview Lessons", values: ["check", "check", "check", "check", "check"] },
  { label: "Methods Lessons", values: ["check", "check", "check", "check", "check"] },
  { label: "Practice Activities", values: ["check", "check", "check", "check", "check"] },
  { label: "Practice Tests", values: ["check", "check", "check", "check", "check"] },
  { section: "Teacher Feedback" },
  { label: "Mock Tests", values: ["-", "check", "check", "check", "check"] },
  { label: "Writing Assessments", values: ["-", "-", "4", "8", "12"] },
  { label: "Speaking Assessments", values: ["-", "-", "1", "2", "3"] },
  { section: "Teacher Sessions" },
  { label: "Live Classes", values: ["25", "25", "Unlimited", "Unlimited", "Unlimited"] },
  { label: "Tutorials", values: ["-", "-", "1", "2", "3"] },
  { label: "Pre-test Strategy Session", values: ["-", "-", "-", "check", "check"] },
  { label: "Post-test Consultation", values: ["-", "-", "-", "-", "check"] },
];

const whyCards = [
  {
    icon: "OK",
    title: "IELTS-format Practice Tests",
    detail: "Practise with IELTS-style question formats, listening audio, answer keys, and reading passages.",
  },
  {
    icon: "AI",
    title: "AI-Powered Band Score Prediction",
    detail: "Get instant feedback on performance in Listening, Reading, Writing, and Speaking using IELTS-style scoring standards.",
  },
  {
    icon: "W",
    title: "Expert Writing Evaluations & Model Answers",
    detail: "Learn from high-band writing samples, grammar insights, and examiner-style corrections that build confidence.",
  },
  {
    icon: "SP",
    title: "Speaking Practice with AI & Community Feedback",
    detail: "Practice speaking topics, record responses, and review pronunciation, fluency, coherence, and vocabulary feedback.",
  },
  {
    icon: "GL",
    title: "Global Access & Multilingual Support",
    detail: "Study from Vietnam or anywhere else with browser-based access, flexible lessons, and clear learner guidance.",
  },
  {
    icon: "UP",
    title: "Backed by Educator Review & Learner Evidence",
    detail: "Built around teacher review, IELTS-style training workflows, and transparent progress evidence.",
  },
];

const howSteps = [
  {
    title: "Take a Free Mock Test",
    detail: "Choose Academic or General Training. Experience exam-style timing, layout, and pressure.",
    theme: "study",
  },
  {
    title: "Get AI-Generated Band Score & Insights",
    detail: "Receive detailed analysis, know exactly where you stand, and what to improve next.",
    theme: "score",
  },
  {
    title: "Train Smarter & Improve Fast",
    detail: "Follow targeted lessons, vocabulary lists, and personalized writing and speaking practice.",
    theme: "train",
  },
];

const resultFeatures = [
  "Realistic computer-based IELTS mock tests",
  "Instant scoring & detailed answer explanations",
  "Exam-style environment with timer and auto-submit",
  "Writing & Speaking evaluation with model responses",
  "Vocabulary & grammar training for all levels",
  "Global ranking & performance dashboard",
  "Access from mobile, tablet, or desktop",
];

const faqs = [
  {
    question: "Is IELTS THÙY MINH for Academic or General Training?",
    answer: "Both. Students can choose Academic or General Training when they start their test or course package.",
  },
  {
    question: "How accurate is your band prediction?",
    answer: "The platform uses IELTS-style criteria, answer keys, rubrics, and teacher review workflows to provide a practical estimated band.",
  },
  {
    question: "Can I prepare from anywhere?",
    answer: "Yes. Students can study from mobile, tablet, laptop, or desktop with online lessons and practice records.",
  },
  {
    question: "What makes IELTS THÙY MINH better than others?",
    answer: "It combines question bank practice, answer explanations, teacher feedback, progress evidence, and premium learning dashboards in one place.",
  },
];

const examOptions = ["Under 4 weeks", "4-8 weeks", "8+ weeks", "Not sure yet"];

const aiSkillCards = [
  { title: "Speaking", detail: "2 free scorings/day", icon: "Mic", color: "orange" },
  { title: "Writing", detail: "2 free scorings/day", icon: "Pen", color: "violet" },
  { title: "Listening", detail: "Cambridge-style questions", icon: "Aud", color: "green" },
  { title: "Reading", detail: "Cambridge-style questions", icon: "Read", color: "blue" },
];

const guideCards = [
  { title: "Writing Task 2", detail: "Essay structures & samples", icon: "W2", color: "violet" },
  { title: "Speaking", detail: "All 3 parts + cue cards", icon: "Sp", color: "orange" },
  { title: "Writing Task 1", detail: "Charts, graphs & maps", icon: "W1", color: "green" },
  { title: "Reading", detail: "Question-type strategies", icon: "Rd", color: "blue" },
  { title: "Immigration Prep", detail: "Canada, UK & Australia", icon: "Im", color: "pink" },
  { title: "University Admission", detail: "Target-score roadmaps", icon: "Un", color: "coral" },
];

const languagePracticeCards = [
  {
    title: "IELTS Vocabulary",
    label: "Vocabulary",
    href: "/vocabulary",
    tests: "Practice library",
    questions: "Learner-safe items",
    tone: "vocab",
  },
  {
    title: "IELTS Grammar",
    label: "Grammar",
    href: "/grammar-academy",
    tests: "Practice library",
    questions: "Learner-safe items",
    tone: "grammar",
  },
];

export default function IELTSGeneralOnlinePage() {
  return (
    <>
      <section className="general-online-hero">
        <div className="general-online-copy">
          <a className="general-read-more" href="#general-features">
            [ Read more ]
          </a>
          <h1>Prepare for IELTS General Online</h1>
          <p>
            A friendly IELTS General course hub for packages, classes, practice questions,
            answer keys, mock tests, and teacher feedback.
          </p>
          <a className="general-package-button" href="#general-features">
            View packages
          </a>
        </div>

        <aside className="general-browser-mock" aria-label="IELTS General online dashboard preview">
          <div className="mock-window-bar">
            <span />
            <span />
            <span />
          </div>
          <div className="mock-dashboard">
            <div className="mock-profile">
              <span className="mock-avatar" />
              <strong>Thùy Minh</strong>
              <small>IELTS General</small>
              <b>Home</b>
              <b>Score calculator</b>
              <b>Course materials</b>
              <b>Assignments</b>
            </div>
            <div className="mock-classes">
              <p className="kicker">Online Classes</p>
              {["IELTS Speaking: Food", "Group Class: Listening", "Writing Task 1", "Grammar Clinic"].map((item) => (
                <div className="mock-class-row" key={item}>
                  <span />
                  <div>
                    <strong>{item}</strong>
                    <small>Live class - Register now</small>
                  </div>
                  <em>Register</em>
                </div>
              ))}
            </div>
            <div className="mock-pathway">
              <p className="kicker">Study Pathway</p>
              <ol>
                <li>Speaking</li>
                <li>Listening</li>
                <li>Reading</li>
                <li>Writing</li>
              </ol>
            </div>
          </div>
        </aside>
      </section>

      <section className="general-guides-section" aria-label="Listening audio production operations">
        <div className="guides-copy">
          <p className="kicker">Production audio workflow</p>
          <h2>Listening Audio Download Hub</h2>
          <p>
            Open the linked operations page to review generated Listening MP3 files, QA-verified audio,
            needs-review audio, and the `IELTS DOWNLOAD` handoff folder in THANH BINH THAI.
          </p>
          <a className="guides-button" href="/admin/listening-audio/downloads">
            Open Audio Download Hub
            <span aria-hidden="true">-&gt;</span>
          </a>
        </div>
        <div className="guides-grid">
          <article className="guide-card">
            <span className="guide-icon blue">DL</span>
            <h3>Download Folder</h3>
            <p>D:\THANH BINH THAI\IELTS DOWNLOAD stores preserved audio exports and QA reports.</p>
          </article>
          <article className="guide-card">
            <span className="guide-icon green">QA</span>
            <h3>Verified Audio</h3>
            <p>Only QA-verified Listening audio is treated as production-ready for students.</p>
          </article>
          <article className="guide-card">
            <span className="guide-icon orange">AI</span>
            <h3>Next Render Batch</h3>
            <p>The admin download page shows the next OpenAI TTS batch command for remaining audio.</p>
          </article>
          <article className="guide-card">
            <span className="guide-icon violet">NC</span>
            <h3>New Chat Handoff</h3>
            <p>Use the handoff file for a new chat named Tao code tai IELTS audio.</p>
          </article>
        </div>
      </section>

      <section className="general-ai-section">
        <h2>
          IELTS Preparation,
          <span>Powered by AI</span>
        </h2>
        <p className="ai-question">When is your IELTS exam?</p>
        <div className="ai-option-row">
          {examOptions.map((option) => (
            <button type="button" key={option}>
              {option}
            </button>
          ))}
        </div>
        <p className="ai-main-copy">
          Achieve your target score with instant, accurate feedback and personalised progress tracking.
        </p>
        <a className="ai-score-button" href="/mock-test">
          Get my practice band estimate
        </a>
        <div className="ai-proof-card">
          <div className="ai-proof-list">
            <span>Practice estimate</span>
            <span>Answer-key data</span>
            <span>Teacher review ready</span>
            <span>Speaking scoring</span>
          </div>
          <h3>IELTS THÙY MINH AI Score = IELTS-style estimate</h3>
          <p>
            We use real test patterns, answer keys, rubrics, and progress data to estimate
            your band and show what to improve next.
          </p>
        </div>
        <div className="ai-skill-grid">
          {aiSkillCards.map((card) => (
            <article className="ai-skill-card" key={card.title}>
              <span className={`ai-skill-icon ${card.color}`}>{card.icon}</span>
              <h3>{card.title}</h3>
              <p>{card.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="general-how-section">
        <div className="general-section-heading">
          <h2>How it works</h2>
          <p>Your 3-step path to IELTS excellence.</p>
        </div>
        <span className="how-arrow left" aria-hidden="true" />
        <span className="how-arrow right" aria-hidden="true" />
        <div className="general-how-viewport">
          <div className="general-how-track">
            {howSteps.map((step, index) => (
              <article className="general-how-slide" key={step.title}>
                <div className={`how-illustration ${step.theme}`} aria-hidden="true">
                  <span className="how-person" />
                  <span className="how-object" />
                </div>
                <div className="how-copy">
                  <h3>{step.title}</h3>
                  <p>{step.detail}</p>
                  <div className="how-dots" aria-hidden="true">
                    {howSteps.map((dot, dotIndex) => (
                      <span className={dotIndex === index ? "active" : ""} key={dot.title} />
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
        <a className="how-start-button" href="/mock-test">
          Start Practice Test
        </a>
      </section>

      <section className="general-guides-section">
        <div className="guides-copy">
          <p className="kicker">Free study guides - no sign-up</p>
          <h2>Not ready to practice yet? Start with our free guides.</h2>
          <p>
            Curated IELTS-style guides with practice sample answers, writing structures,
            speaking models, and step-by-step strategies for every goal.
          </p>
          <a className="guides-button" href="/book-library">
            Browse all free guides
            <span aria-hidden="true">-&gt;</span>
          </a>
        </div>
        <div className="guides-grid">
          {guideCards.map((guide) => (
            <article className="guide-card" key={guide.title}>
              <span className={`guide-icon ${guide.color}`}>{guide.icon}</span>
              <h3>{guide.title}</h3>
              <p>{guide.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="language-practice-section">
        <div className="general-section-heading">
          <h2>
            Practice <span>Vocabulary & Grammar</span>
          </h2>
          <p>
            Revise and practice grammar and vocabulary to boost your language level and
            communicate better in English.
          </p>
        </div>
        <div className="language-card-grid">
          {languagePracticeCards.map((card) => (
            <a className="language-card" href={card.href} key={card.title}>
              <div className={`language-card-cover ${card.tone}`}>
                <strong>{card.label}</strong>
                <span>IELTS</span>
              </div>
              <div className="language-card-body">
                <h3>{card.title}</h3>
                <p><b>Tests</b> {card.tests}</p>
                <p><b>Questions</b> {card.questions}</p>
                <p><b>People</b> participants</p>
              </div>
            </a>
          ))}
        </div>
      </section>

      <section className="general-package-showcase" id="packages">
        <div className="general-section-heading">
          <h2>Choose the IELTS General learning path that best fits you.</h2>
          <p>
            Payment is intentionally disabled. Administrators can assign the right access path
            after placement, teacher review, or enrolment approval.
          </p>
        </div>

        <div className="general-package-card-grid">
          {packages.map((item) => (
            <article className={`general-package-card ${item.color} ${item.popular ? "popular" : ""}`} key={item.name}>
              {item.popular ? <span className="popular-ribbon">Most Popular</span> : null}
              <h3>{item.name}</h3>
              <p className="package-price">
                {item.access}
                <span>ACCESS</span>
              </p>
              <strong>Assigned by administrator</strong>
              <small>No online checkout in this build</small>
              <p>{item.description}</p>
              <a className="package-start-button" href="#compare-packages">
                Request Access
              </a>
              <a className="package-feature-link" href="#compare-packages">
                See all features
              </a>
            </article>
          ))}
        </div>
      </section>

      <section className="general-compare-panel" id="compare-packages">
        <div className="general-section-heading">
          <h2>Compare IELTS General access paths</h2>
          <p>View all IELTS General inclusions without payment or checkout controls.</p>
        </div>

        <div className="general-compare-table-wrap">
          <table className="general-compare-table">
            <thead>
              <tr>
                <th>Feature</th>
                {packages.map((item) => (
                  <th className={item.popular ? "popular-column" : ""} key={item.name}>
                    {item.popular ? <span className="popular-mini">Most Popular</span> : null}
                    <strong className={item.color}>{item.name}</strong>
                    <span>{item.access}</span>
                    <a href="#packages">Request Access</a>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row) =>
                "section" in row ? (
                  <tr className="compare-section-row" key={row.section}>
                    <td colSpan={6}>{row.section}</td>
                  </tr>
                ) : (
                  <tr key={row.label}>
                    <td>{row.label}</td>
                    {row.values.map((value, index) => (
                      <td className={packages[index].popular ? "popular-column" : ""} key={`${row.label}-${packages[index].name}`}>
                        {value === "check" ? <span className={`compare-check ${packages[index].color}`}>Included</span> : value}
                      </td>
                    ))}
                  </tr>
                ),
              )}
              <tr className="compare-action-row">
                <td />
                {packages.map((item) => (
                  <td className={item.popular ? "popular-column" : ""} key={`${item.name}-action`}>
                    <a className={`compare-start ${item.color}`} href="#packages">Request Access</a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="general-why-section">
        <div className="general-section-heading">
          <h2>Why IELTS THÙY MINH</h2>
          <p>Everything you need to achieve your target band score.</p>
        </div>

        <div className="general-why-grid">
          {whyCards.map((card) => (
            <article className="general-why-card" key={card.title}>
              <span className="general-why-icon">{card.icon}</span>
              <h3>{card.title}</h3>
              <p>{card.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="general-results-section">
        <div className="general-section-heading">
          <h2>Features designed for results</h2>
          <p>Why learners worldwide love IELTS THÙY MINH.</p>
        </div>
        <div className="results-orbit">
          <a className="results-center" href="/mock-test">
            <span>Start Free</span>
            <span>IELTS Test</span>
            <b aria-hidden="true">v</b>
          </a>
          {resultFeatures.map((feature, index) => (
            <span className={`result-bubble bubble-${index + 1}`} key={feature}>
              {feature}
            </span>
          ))}
        </div>
      </section>

      <section className="general-feature-panel" id="general-features">
        <div className="general-feature-heading">
          <h2>Your IELTS General Course Features</h2>
          <p>High quality IELTS General test practice materials designed for online learning.</p>
        </div>

        <div className="general-feature-grid">
          {features.map((feature) => (
            <details className="general-feature-item" key={feature.title}>
              <summary>
                <span className={`general-feature-icon ${feature.color}`}>{feature.icon}</span>
                <strong>{feature.title}</strong>
                <span className="general-plus" aria-hidden="true">+</span>
              </summary>
              <p>{feature.detail}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="general-faq-section">
        <div className="general-section-heading">
          <h2>FAQ</h2>
          <p>Frequently Asked Questions</p>
        </div>
        <div className="general-faq-list">
          {faqs.map((item, index) => (
            <details className="general-faq-item" key={item.question} open={index === 0}>
              <summary>
                <strong>{item.question}</strong>
                <span aria-hidden="true" />
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
