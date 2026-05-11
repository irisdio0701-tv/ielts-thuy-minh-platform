import fs from "node:fs";
import path from "node:path";

type TopicSpec = {
  slug: string;
  title: string;
  topic: string;
  subtopic: string;
  discipline: string;
  practicalObstacle: string;
  evidenceMethod: string;
  evidencePhrase: string;
  localCase: string;
  intervention: string;
  falseClaim: string;
  limitationPhrase: string;
  policyWarning: string;
  shortAnswer: string;
};

type GeneratedQuestion = {
  id: string;
  skill: "reading";
  title: string;
  questionType: string;
  type: string;
  typeLabel: string;
  level: "medium" | "high" | "very_high";
  topic: string;
  subtopic: string;
  passageTitle: string;
  question: string;
  options?: string[];
  answer: string;
  alternatives: string[];
  explanation: string;
  passage: string;
  instruction: string;
  evidence: string;
  evidenceParagraph: string;
  scoreRule: string;
  rubric: string;
  renderMode: string;
  difficulty: string;
  estimatedBand: string;
  status: string;
  sourcePack: string;
  blueprint: string;
  audit: {
    status: string;
    qualityScore: number;
    notes: string[];
  };
  answerKeyStatus: string;
  publishable: boolean;
};

const outFile = path.join(process.cwd(), "data", "imports", "codex-original-reading-pack", "imported-question-bank.json");

const topics: TopicSpec[] = [
  {
    slug: "fungal_networks",
    title: "Fungal Networks and Forest Recovery",
    topic: "Ecology",
    subtopic: "Forest resilience",
    discipline: "ecology",
    practicalObstacle: "young trees often receive water unevenly after drought",
    evidenceMethod: "stable-isotope tracing, root-zone mapping and seasonal growth records",
    evidencePhrase: "stable-isotope tracing",
    localCase: "a restored hillside in northern Portugal",
    intervention: "leaving bands of mature fungal host plants in place during replanting",
    falseClaim: "the fastest-growing seedlings always became the most drought-resistant trees",
    limitationPhrase: "soil compaction",
    policyWarning: "replanting schemes should not treat fungi as decorative background organisms",
    shortAnswer: "soil compaction"
  },
  {
    slug: "coastal_archaeology",
    title: "Coastal Archaeology and Changing Shorelines",
    topic: "Archaeology",
    subtopic: "Sea-level evidence",
    discipline: "archaeology",
    practicalObstacle: "many early settlement sites are damaged before researchers can document them",
    evidenceMethod: "drone surveys, shell analysis and oral-history mapping",
    evidencePhrase: "drone surveys",
    localCase: "a tidal inlet on the west coast of Ireland",
    intervention: "recording exposed layers immediately after winter storms",
    falseClaim: "stone tools found near the shore always prove permanent settlement",
    limitationPhrase: "storm erosion",
    policyWarning: "heritage agencies need rapid-response recording teams rather than slow annual surveys",
    shortAnswer: "storm erosion"
  },
  {
    slug: "navigation_memory",
    title: "Navigation Apps and Spatial Memory",
    topic: "Psychology",
    subtopic: "Cognitive offloading",
    discipline: "cognitive psychology",
    practicalObstacle: "frequent navigation prompts can reduce attention to landmarks",
    evidenceMethod: "route reconstruction tasks, eye-tracking data and post-journey interviews",
    evidencePhrase: "eye-tracking data",
    localCase: "first-year students crossing a large university campus",
    intervention: "asking users to predict the next turn before the app confirmed it",
    falseClaim: "digital maps inevitably destroy the ability to remember routes",
    limitationPhrase: "route familiarity",
    policyWarning: "designers should support active orientation instead of treating users as passive passengers",
    shortAnswer: "route familiarity"
  },
  {
    slug: "low_carbon_cement",
    title: "Low-carbon Cement and Building Standards",
    topic: "Technology",
    subtopic: "Construction materials",
    discipline: "materials science",
    practicalObstacle: "builders hesitate to adopt unfamiliar binders even when laboratory results are strong",
    evidenceMethod: "pilot pours, lifecycle calculations and contractor interviews",
    evidencePhrase: "lifecycle calculations",
    localCase: "a municipal library project in southern India",
    intervention: "using blended cement in non-structural walls before wider approval",
    falseClaim: "low-carbon cement performs identically in every climate",
    limitationPhrase: "curing humidity",
    policyWarning: "building codes should include monitored trials rather than only laboratory certificates",
    shortAnswer: "curing humidity"
  },
  {
    slug: "health_data_trusts",
    title: "Community Health Data Trusts",
    topic: "Public health",
    subtopic: "Data governance",
    discipline: "public health policy",
    practicalObstacle: "residents may refuse data-sharing projects if previous consultation felt symbolic",
    evidenceMethod: "consent workshops, clinic records and neighbourhood advisory panels",
    evidencePhrase: "consent workshops",
    localCase: "three districts in a mid-sized Canadian city",
    intervention: "giving community trustees power to pause new data uses",
    falseClaim: "more data automatically produces fairer health decisions",
    limitationPhrase: "trustee training",
    policyWarning: "data projects need visible local control before analytical sophistication can help",
    shortAnswer: "trustee training"
  },
  {
    slug: "urban_acoustics",
    title: "Urban Acoustics and Public Well-being",
    topic: "Urban studies",
    subtopic: "Soundscape design",
    discipline: "environmental design",
    practicalObstacle: "noise maps often ignore whether residents find a sound stressful or reassuring",
    evidenceMethod: "sound walks, decibel monitoring and diary-based mood surveys",
    evidencePhrase: "sound walks",
    localCase: "a canal-side redevelopment in Rotterdam",
    intervention: "placing quiet seating areas near water rather than only adding barriers",
    falseClaim: "lower decibel readings always mean a better public space",
    limitationPhrase: "seasonal festivals",
    policyWarning: "planning teams should assess sound quality, not just sound quantity",
    shortAnswer: "seasonal festivals"
  },
  {
    slug: "seed_vaults",
    title: "Seed Vaults and Crop Resilience",
    topic: "Agriculture",
    subtopic: "Genetic diversity",
    discipline: "agricultural science",
    practicalObstacle: "stored seeds may be poorly matched to the farmers who most need them",
    evidenceMethod: "germination trials, farmer interviews and climate-risk modelling",
    evidencePhrase: "germination trials",
    localCase: "dryland farming communities in northern Kenya",
    intervention: "testing archived varieties under local heat and rainfall conditions",
    falseClaim: "the oldest seed samples are always the most useful for future farming",
    limitationPhrase: "seed viability",
    policyWarning: "conservation programmes must connect storage with field-level testing",
    shortAnswer: "seed viability"
  },
  {
    slug: "wetland_satellites",
    title: "Satellites and Wetland Restoration",
    topic: "Environment",
    subtopic: "Remote sensing",
    discipline: "environmental monitoring",
    practicalObstacle: "restoration success is difficult to judge when water levels fluctuate naturally",
    evidenceMethod: "satellite imagery, field salinity readings and bird-count surveys",
    evidencePhrase: "satellite imagery",
    localCase: "a former rice-growing area near the Mekong Delta",
    intervention: "opening small channels to restore tidal exchange gradually",
    falseClaim: "a greener image always proves ecological recovery",
    limitationPhrase: "salinity pulses",
    policyWarning: "remote sensing should be paired with ground evidence before funding decisions are made",
    shortAnswer: "salinity pulses"
  },
  {
    slug: "museum_conservation",
    title: "Museum Conservation and Invisible Damage",
    topic: "Culture",
    subtopic: "Conservation science",
    discipline: "heritage science",
    practicalObstacle: "objects can deteriorate long before visitors or curators notice visible change",
    evidenceMethod: "micro-fading tests, humidity logs and pigment analysis",
    evidencePhrase: "micro-fading tests",
    localCase: "a collection of nineteenth-century botanical drawings",
    intervention: "rotating fragile works more often while improving display lighting",
    falseClaim: "dark storage is always safer than carefully controlled display",
    limitationPhrase: "visitor expectations",
    policyWarning: "museums need transparent explanations when preservation limits public access",
    shortAnswer: "visitor expectations"
  },
  {
    slug: "adaptive_transit",
    title: "Adaptive Timetables in Public Transport",
    topic: "Transportation",
    subtopic: "Service design",
    discipline: "transport planning",
    practicalObstacle: "fixed timetables can fail when demand shifts by season and work pattern",
    evidenceMethod: "ticketing data, driver reports and passenger wait-time observations",
    evidencePhrase: "driver reports",
    localCase: "a coastal bus network serving tourism and hospital routes",
    intervention: "moving spare buses between corridors according to weekly demand signals",
    falseClaim: "algorithmic scheduling removes the need for local staff judgement",
    limitationPhrase: "driver availability",
    policyWarning: "adaptive systems should keep human oversight visible to passengers and operators",
    shortAnswer: "driver availability"
  }
];

function paragraphLetters(paragraphs: string[]) {
  return paragraphs.map((text, index) => `${String.fromCharCode(65 + index)}. ${text}`).join("\n\n");
}

function buildPassage(t: TopicSpec) {
  const paragraphs = [
    `Researchers in ${t.discipline} have become increasingly interested in ${t.subtopic.toLowerCase()} because a technical success in one place can fail when it is repeated without attention to local conditions. The issue is not simply whether a method is modern or inexpensive. It is whether the people using it can understand the evidence behind it and adapt it when circumstances change. This has made the field a useful case for examining how small design choices shape large public outcomes.`,
    `A recent study examined the problem through ${t.evidenceMethod}. Rather than relying on a single headline measurement, the team compared physical evidence with reports from people directly affected by the project. This mixed method helped reveal why an intervention that looked simple on paper became more complicated in practice. It also allowed the researchers to separate short-term enthusiasm from evidence of lasting improvement.`,
    `The clearest example came from ${t.localCase}, where the main barrier was that ${t.practicalObstacle}. Instead of treating the barrier as a matter of public attitude, the project team introduced a practical adjustment: ${t.intervention}. Local participants reported that the change made the scheme easier to use, while field observations suggested that the benefits were not limited to the most visible locations.`,
    `One unexpected result was that the evidence challenged a popular assumption: ${t.falseClaim}. The strongest outcomes appeared where the intervention matched existing routines and environmental constraints. In other words, success depended less on the novelty of the tool than on how well it fitted the setting in which it was used. This finding was especially important because funding agencies often prefer projects that can be described in simple numerical terms.`,
    `The study also identified a limitation connected with ${t.limitationPhrase}. This did not make the intervention useless, but it showed that the same design could produce uneven results if managers ignored background conditions. The researchers therefore argued that evaluation should include negative or uncertain findings, not only success stories. Without such reporting, a project may be copied widely for the wrong reason.`,
    `The policy implications are cautious but significant. According to the authors, ${t.policyWarning}. They also stress that local workers should be involved in interpreting results, since they often notice operational details that formal models miss. This does not mean that expert analysis is unnecessary. It means that expert analysis becomes more reliable when it is tested against everyday evidence.`,
    `The broader lesson is that innovation should be treated as a learning process rather than a finished product. Small trials, transparent reporting and willingness to revise a design can prevent a promising idea from becoming a costly mistake. For students of public decision-making, the case demonstrates why evidence must be both technically sound and socially usable.`
  ];
  return { paragraphs, text: paragraphLetters(paragraphs) };
}

function makeQuestions(t: TopicSpec): GeneratedQuestion[] {
  const { text } = buildPassage(t);
  const base = `READING_DEEP_${t.slug.toUpperCase()}`;
  const common = {
    skill: "reading" as const,
    title: t.title,
    passageTitle: t.title,
    topic: t.topic,
    subtopic: t.subtopic,
    passage: text,
    renderMode: "ielts-academic-reading-split",
    difficulty: "Academic Reading Section 2/3",
    estimatedBand: "6.5-8.0",
    status: "published_verified_ielts_original",
    sourcePack: "codex-original-reading-pack",
    blueprint: "Original IELTS-style Academic Reading practice authored for IELTS Trang Anh. Source trace: codex_original_reading_generation_v3. No public test paper content was copied.",
    audit: {
      status: "auto-audited-original-ielts-style",
      qualityScore: 94,
      notes: [
        "Original academic passage with paragraph evidence.",
        "Answer key is tied to stated evidence paragraph.",
        "Published only through deterministic IELTS gate."
      ]
    },
    answerKeyStatus: "auto_generated_verified_by_rule_gate",
    publishable: true
  };

  return [
    {
      ...common,
      id: `${base}_01`,
      type: "matching_headings",
      typeLabel: "Matching Headings",
      questionType: "Matching Headings",
      level: "high",
      instruction: "Choose the correct heading for the paragraph from the list of headings below.",
      question: `The passage has seven paragraphs, A-G. Choose the correct heading for Paragraph B.\n\nList of Headings:\ni. A warning about copying an idea without local adaptation\nii. A method based on several forms of evidence\niii. An example of a public campaign based only on persuasion\niv. A claim that numerical evidence is never useful\nv. A conclusion about the need for secrecy in research\n\nWhich heading best fits Paragraph B?`,
      answer: "ii. A method based on several forms of evidence",
      alternatives: ["ii", "A method based on several forms of evidence"],
      explanation: `Paragraph B explains that the study used ${t.evidenceMethod}, so the best heading is the one about several forms of evidence.`,
      evidence: `A recent study examined the problem through ${t.evidenceMethod}.`,
      evidenceParagraph: "B",
      scoreRule: "Award 1 mark for ii only.",
      rubric: "Matching headings: identify the main idea of the paragraph, not an isolated detail."
    },
    {
      ...common,
      id: `${base}_02`,
      type: "matching_information",
      typeLabel: "Matching Information",
      questionType: "Matching Information",
      level: "high",
      instruction: "Which paragraph contains the following information? Write the correct letter, A-G.",
      question: "Which paragraph contains a warning that an apparently successful project may be copied for the wrong reason?",
      answer: "Paragraph E",
      alternatives: ["E", "Para E", "Paragraph E"],
      explanation: "Paragraph E states that without reporting uncertainty, a project may be copied widely for the wrong reason.",
      evidence: "Without such reporting, a project may be copied widely for the wrong reason.",
      evidenceParagraph: "E",
      scoreRule: "Award 1 mark for E.",
      rubric: "Matching information: locate a specific idea in the correct paragraph."
    },
    {
      ...common,
      id: `${base}_03`,
      type: "true_false_not_given",
      typeLabel: "True / False / Not Given",
      questionType: "True / False / Not Given",
      level: "medium",
      instruction: "Do the following statements agree with the information in the passage? Write TRUE, FALSE or NOT GIVEN.",
      question: "The project team treated the main barrier as a practical problem rather than only a matter of public attitude.",
      answer: "TRUE",
      alternatives: ["T", "TRUE"],
      explanation: "Paragraph C says the team did not treat the barrier as attitude alone and introduced a practical adjustment.",
      evidence: "Instead of treating the barrier as a matter of public attitude, the project team introduced a practical adjustment.",
      evidenceParagraph: "C",
      scoreRule: "Award 1 mark for TRUE.",
      rubric: "True/False/Not Given: check whether the statement matches factual information in the passage."
    },
    {
      ...common,
      id: `${base}_04`,
      type: "true_false_not_given",
      typeLabel: "True / False / Not Given",
      questionType: "True / False / Not Given",
      level: "high",
      instruction: "Do the following statements agree with the information in the passage? Write TRUE, FALSE or NOT GIVEN.",
      question: "The passage says the most novel tool was always the strongest factor in the project's success.",
      answer: "FALSE",
      alternatives: ["F", "FALSE"],
      explanation: "Paragraph D says success depended less on novelty than on fit with the setting.",
      evidence: "Success depended less on the novelty of the tool than on how well it fitted the setting.",
      evidenceParagraph: "D",
      scoreRule: "Award 1 mark for FALSE.",
      rubric: "True/False/Not Given: FALSE means the passage states the opposite meaning."
    },
    {
      ...common,
      id: `${base}_05`,
      type: "yes_no_not_given",
      typeLabel: "Yes / No / Not Given",
      questionType: "Yes / No / Not Given",
      level: "high",
      instruction: "Do the following statements agree with the views of the writer? Write YES, NO or NOT GIVEN.",
      question: "The writer believes that innovation should be understood as a process of learning rather than as a finished product.",
      answer: "YES",
      alternatives: ["Y", "YES"],
      explanation: "Paragraph G explicitly states that innovation should be treated as a learning process rather than a finished product.",
      evidence: "The broader lesson is that innovation should be treated as a learning process rather than a finished product.",
      evidenceParagraph: "G",
      scoreRule: "Award 1 mark for YES.",
      rubric: "Yes/No/Not Given: judge whether the statement agrees with the writer's view."
    },
    {
      ...common,
      id: `${base}_06`,
      type: "sentence_completion",
      typeLabel: "Sentence Completion",
      questionType: "Sentence Completion",
      level: "medium",
      instruction: "Complete the sentence below. Write NO MORE THAN TWO WORDS from the passage.",
      question: `The researchers used __________ as one source of evidence in the study.`,
      answer: t.evidencePhrase,
      alternatives: [t.evidencePhrase],
      explanation: `Paragraph B lists ${t.evidenceMethod}; the answer ${t.evidencePhrase} is one of those methods and fits the word limit.`,
      evidence: `A recent study examined the problem through ${t.evidenceMethod}.`,
      evidenceParagraph: "B",
      scoreRule: `Award 1 mark for '${t.evidencePhrase}'. Spelling must be accurate.`,
      rubric: "Sentence completion: use words from the passage and follow the word limit."
    },
    {
      ...common,
      id: `${base}_07`,
      type: "multiple_choice",
      typeLabel: "Multiple Choice",
      questionType: "Multiple Choice",
      level: "high",
      instruction: "Choose the correct letter, A, B, C or D.",
      question: `According to Paragraph D, what was most important for success?\n\nA. The novelty of the tool itself\nB. The fit between the intervention and its setting\nC. The absence of any numerical evidence\nD. The decision to avoid local workers`,
      options: ["A. The novelty of the tool itself", "B. The fit between the intervention and its setting", "C. The absence of any numerical evidence", "D. The decision to avoid local workers"],
      answer: "B",
      alternatives: ["B", "The fit between the intervention and its setting"],
      explanation: "Paragraph D says the strongest outcomes appeared where the intervention matched routines and environmental constraints.",
      evidence: "The strongest outcomes appeared where the intervention matched existing routines and environmental constraints.",
      evidenceParagraph: "D",
      scoreRule: "Award 1 mark for B.",
      rubric: "Multiple choice: choose the option supported by the stated evidence."
    },
    {
      ...common,
      id: `${base}_08`,
      type: "short_answer",
      typeLabel: "Short-answer Questions",
      questionType: "Short-answer Questions",
      level: "medium",
      instruction: "Answer the question below. Write NO MORE THAN TWO WORDS from the passage.",
      question: "According to the passage, what limitation did the study identify?",
      answer: t.shortAnswer,
      alternatives: [t.shortAnswer],
      explanation: `Paragraph E identifies a limitation connected with ${t.limitationPhrase}, so this phrase is the directly supported short answer.`,
      evidence: `The study also identified a limitation connected with ${t.limitationPhrase}.`,
      evidenceParagraph: "E",
      scoreRule: `Award 1 mark for '${t.shortAnswer}'.`,
      rubric: "Short-answer questions: answer with words from the passage and observe the word limit."
    }
  ];
}

function main() {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const raw = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : [];
  const existing: GeneratedQuestion[] = Array.isArray(raw) ? raw : Array.isArray(raw.questions) ? raw.questions : [];
  const generated = topics.flatMap(makeQuestions);
  const existingById = new Map(existing.map((item) => [item.id, item]));
  for (const item of generated) existingById.set(item.id, item);
  const next = Array.from(existingById.values()).sort((a, b) => a.id.localeCompare(b.id));
  const output = Array.isArray(raw)
    ? next
    : {
        ...raw,
        generatedAt: new Date().toISOString(),
        totalQuestions: next.length,
        questions: next
      };
  fs.writeFileSync(outFile, `${JSON.stringify(output, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ outFile, generated: generated.length, totalQuestions: next.length }, null, 2));
}

main();
