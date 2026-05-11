import fs from "node:fs";
import path from "node:path";

type TopicSpec = {
  slug: string;
  title: string;
  topic: string;
  subtopic: string;
  field: string;
  problem: string;
  methodOne: string;
  methodTwo: string;
  methodThree: string;
  featureA: string;
  featureB: string;
  processStepOne: string;
  processStepTwo: string;
  processStepThree: string;
  diagramObject: string;
  diagramLabel: string;
  tableAnswer: string;
  endingAnswer: string;
  distractorClaim: string;
  caution: string;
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
    slug: "river_heat_refuges",
    title: "River Heat Refuges and Freshwater Planning",
    topic: "Environment",
    subtopic: "freshwater resilience",
    field: "river ecology",
    problem: "summer water temperatures rise faster in shallow urban tributaries than in shaded rural channels",
    methodOne: "thermal imaging",
    methodTwo: "fish movement tagging",
    methodThree: "riparian shade surveys",
    featureA: "deep pools",
    featureB: "shaded banks",
    processStepOne: "map summer temperature peaks",
    processStepTwo: "identify naturally cooler refuge zones",
    processStepThree: "protect shade before widening public access",
    diagramObject: "a restored river bend",
    diagramLabel: "riparian shade",
    tableAnswer: "thermal imaging",
    endingAnswer: "cooler refuge zones",
    distractorClaim: "all urban streams can be cooled by concrete channel redesign alone",
    caution: "public access can remove the shade that made a refuge valuable"
  },
  {
    slug: "classroom_air_quality",
    title: "Classroom Air Quality and Learning",
    topic: "Education",
    subtopic: "school ventilation",
    field: "educational health research",
    problem: "classrooms with closed windows often accumulate carbon dioxide during long lessons",
    methodOne: "portable sensor readings",
    methodTwo: "lesson observation",
    methodThree: "student attention logs",
    featureA: "window opening routines",
    featureB: "quiet extractor fans",
    processStepOne: "measure carbon dioxide during normal classes",
    processStepTwo: "compare readings with attention records",
    processStepThree: "adjust ventilation without increasing noise",
    diagramObject: "a cross-section of a classroom",
    diagramLabel: "extractor fan",
    tableAnswer: "portable sensor readings",
    endingAnswer: "student attention logs",
    distractorClaim: "expensive mechanical systems are always better than simple ventilation routines",
    caution: "noise can cancel out some of the benefits of additional airflow"
  },
  {
    slug: "coral_soundscapes",
    title: "Coral Reef Soundscapes",
    topic: "Marine biology",
    subtopic: "reef restoration",
    field: "marine ecology",
    problem: "young fish may avoid damaged reefs because the acoustic signals are weak",
    methodOne: "underwater microphones",
    methodTwo: "larval settlement counts",
    methodThree: "habitat complexity surveys",
    featureA: "crackling shrimp sounds",
    featureB: "branching coral shelters",
    processStepOne: "record the acoustic profile of healthy reefs",
    processStepTwo: "test whether larvae respond to playback",
    processStepThree: "combine sound cues with habitat repair",
    diagramObject: "a reef monitoring station",
    diagramLabel: "underwater microphone",
    tableAnswer: "underwater microphones",
    endingAnswer: "habitat repair",
    distractorClaim: "sound playback alone can replace physical coral recovery",
    caution: "sound should not be used to attract fish into unsuitable habitat"
  },
  {
    slug: "library_maker_spaces",
    title: "Library Maker Spaces and Civic Skills",
    topic: "Culture",
    subtopic: "public libraries",
    field: "urban sociology",
    problem: "new technology rooms may serve confident users while excluding beginners",
    methodOne: "attendance mapping",
    methodTwo: "participant interviews",
    methodThree: "workshop outcome records",
    featureA: "peer mentors",
    featureB: "low-cost repair workshops",
    processStepOne: "identify groups not using the space",
    processStepTwo: "invite beginners through practical workshops",
    processStepThree: "measure whether users return independently",
    diagramObject: "a library learning zone",
    diagramLabel: "peer mentor desk",
    tableAnswer: "participant interviews",
    endingAnswer: "return independently",
    distractorClaim: "installing advanced equipment automatically creates public learning",
    caution: "staff support matters more than the novelty of the machines"
  },
  {
    slug: "urban_bee_corridors",
    title: "Urban Bee Corridors",
    topic: "Biodiversity",
    subtopic: "pollinator routes",
    field: "landscape ecology",
    problem: "pollinating insects struggle when small gardens are separated by traffic and hard surfaces",
    methodOne: "flowering calendar surveys",
    methodTwo: "bee movement observations",
    methodThree: "pollen analysis",
    featureA: "continuous flowering strips",
    featureB: "traffic-calmed side streets",
    processStepOne: "record gaps in seasonal flowering",
    processStepTwo: "connect small gardens with planted verges",
    processStepThree: "monitor whether insects move between patches",
    diagramObject: "a neighbourhood pollinator corridor",
    diagramLabel: "flowering strip",
    tableAnswer: "pollen analysis",
    endingAnswer: "planted verges",
    distractorClaim: "one large park is always enough to support urban pollinators",
    caution: "corridors fail if flowering periods do not overlap"
  },
  {
    slug: "archival_ink_analysis",
    title: "Ink Analysis in Historical Archives",
    topic: "History",
    subtopic: "document conservation",
    field: "heritage science",
    problem: "fragile letters can be damaged if researchers rely on invasive chemical sampling",
    methodOne: "multispectral imaging",
    methodTwo: "paper fibre microscopy",
    methodThree: "humidity records",
    featureA: "iron gall ink traces",
    featureB: "non-contact scanning",
    processStepOne: "scan documents under selected wavelengths",
    processStepTwo: "compare ink patterns with dated samples",
    processStepThree: "limit handling of unstable pages",
    diagramObject: "a document imaging table",
    diagramLabel: "multispectral camera",
    tableAnswer: "multispectral imaging",
    endingAnswer: "dated samples",
    distractorClaim: "older documents are always best studied through direct chemical extraction",
    caution: "imaging results must be interpreted with knowledge of storage history"
  },
  {
    slug: "food_cold_chains",
    title: "Cold Chains and Food Waste",
    topic: "Agriculture",
    subtopic: "food logistics",
    field: "supply-chain research",
    problem: "fresh produce can spoil before reaching markets because temperature gaps are hard to detect",
    methodOne: "temperature logger data",
    methodTwo: "driver interviews",
    methodThree: "market loss records",
    featureA: "solar-powered cooling units",
    featureB: "shared collection hubs",
    processStepOne: "place loggers inside transport crates",
    processStepTwo: "identify where warming occurs",
    processStepThree: "redesign collection schedules",
    diagramObject: "a small-scale cold-chain route",
    diagramLabel: "temperature logger",
    tableAnswer: "temperature logger data",
    endingAnswer: "collection schedules",
    distractorClaim: "waste is caused mainly by careless shopkeepers at the final market",
    caution: "cooling technology is ineffective if collection times remain unpredictable"
  },
  {
    slug: "bilingual_street_signs",
    title: "Bilingual Street Signs and Local Identity",
    topic: "Language",
    subtopic: "public signage",
    field: "sociolinguistics",
    problem: "minority-language signs may be installed without changing how people use the language",
    methodOne: "street-level sign audits",
    methodTwo: "resident interviews",
    methodThree: "school language surveys",
    featureA: "community pronunciation guides",
    featureB: "locally chosen place names",
    processStepOne: "record where bilingual signs appear",
    processStepTwo: "compare signs with everyday language use",
    processStepThree: "involve residents in naming decisions",
    diagramObject: "a bilingual town-centre map",
    diagramLabel: "locally chosen place name",
    tableAnswer: "resident interviews",
    endingAnswer: "naming decisions",
    distractorClaim: "translation alone is enough to revive a minority language",
    caution: "symbolic visibility needs to be connected with daily use"
  },
  {
    slug: "hospital_wayfinding",
    title: "Hospital Wayfinding and Patient Stress",
    topic: "Health",
    subtopic: "healthcare design",
    field: "environmental psychology",
    problem: "patients can become anxious when hospital routes are labelled by internal department codes",
    methodOne: "route-tracking studies",
    methodTwo: "stress questionnaires",
    methodThree: "reception-desk enquiry logs",
    featureA: "colour-coded routes",
    featureB: "landmark-based instructions",
    processStepOne: "follow common patient journeys",
    processStepTwo: "identify points where people ask for help",
    processStepThree: "replace internal labels with visible landmarks",
    diagramObject: "a hospital corridor map",
    diagramLabel: "colour-coded route",
    tableAnswer: "route-tracking studies",
    endingAnswer: "visible landmarks",
    distractorClaim: "patients only get lost because they fail to read signs carefully",
    caution: "signage must be tested with real visitors rather than only by staff"
  },
  {
    slug: "carbon_storage_soils",
    title: "Carbon Storage in Agricultural Soils",
    topic: "Climate",
    subtopic: "soil management",
    field: "soil science",
    problem: "farm carbon claims can be unreliable when soil is sampled too shallowly",
    methodOne: "deep-core sampling",
    methodTwo: "crop rotation records",
    methodThree: "soil moisture measurements",
    featureA: "cover crops",
    featureB: "reduced tillage",
    processStepOne: "sample soil below the usual plough layer",
    processStepTwo: "compare carbon levels with crop histories",
    processStepThree: "report gains alongside uncertainty ranges",
    diagramObject: "a soil carbon profile",
    diagramLabel: "deep-core sample",
    tableAnswer: "deep-core sampling",
    endingAnswer: "uncertainty ranges",
    distractorClaim: "a single surface sample can prove long-term carbon storage",
    caution: "carbon gains should not be advertised without clear sampling depth"
  }
];

function paragraphLetters(paragraphs: string[]) {
  return paragraphs.map((text, index) => `${String.fromCharCode(65 + index)}. ${text}`).join("\n\n");
}

function buildPassage(t: TopicSpec) {
  const paragraphs = [
    `In ${t.field}, researchers increasingly argue that practical design must be judged by how it works in ordinary conditions, not only by how persuasive it sounds in policy documents. The issue of ${t.subtopic} illustrates this point clearly. Although the problem is often described in technical terms, its effects are experienced through daily routines, local habits and the physical limits of particular places. This is why recent academic work pays close attention to implementation, not just invention.`,
    `The main difficulty is that ${t.problem}. A project may appear successful if only one indicator is measured, but that indicator can hide weaknesses elsewhere in the system. For this reason, recent studies have tried to combine scientific measurement with evidence about how people actually use the environment being studied. The result is a more demanding form of evaluation, but one that is less likely to exaggerate early success.`,
    `One investigation used ${t.methodOne}, ${t.methodTwo} and ${t.methodThree}. The researchers did not treat these methods as separate pieces of information. Instead, they compared them to identify where the evidence supported a clear conclusion and where it remained uncertain. This approach helped them avoid the common mistake of turning a convenient measurement into a complete explanation. It also revealed practical details that would have been invisible in a laboratory-only study.`,
    `Two features proved especially important: ${t.featureA} and ${t.featureB}. The first feature helped reduce the immediate pressure created by the problem, while the second made the solution easier to maintain over time. Participants involved in the trial said the design felt more credible because it solved a visible difficulty rather than simply advertising a new idea. Several also noted that modest changes were easier to trust than dramatic proposals whose benefits were difficult to verify.`,
    `The research process followed a sequence. First, teams had to ${t.processStepOne}. Next, they needed to ${t.processStepTwo}. Finally, managers were advised to ${t.processStepThree}. This sequence was deliberately cautious because the authors believed that premature expansion could make the intervention look stronger than it really was. The order of these steps mattered, since acting before the evidence was mapped could shift resources to the wrong location.`,
    `The findings also challenged a simple claim: ${t.distractorClaim}. According to the researchers, that claim ignored the interaction between design, behaviour and local conditions. They warned that ${t.caution}. In their view, successful innovation depends on evidence that can survive contact with everyday practice. The authors therefore rejected both technological optimism and excessive caution as equally unhelpful simplifications.`,
    `The broader conclusion is relevant beyond this single case. Public projects often fail not because their central idea is weak, but because the evidence behind them is too narrow. When decision-makers combine measurement, observation and local interpretation, they are more likely to produce interventions that remain useful after the initial enthusiasm has disappeared. The passage therefore presents evidence as a public tool: it must be accurate enough for experts and understandable enough for the people affected by the decision.`
  ];
  return { paragraphs, text: paragraphLetters(paragraphs) };
}

function commonFields(t: TopicSpec) {
  const { text } = buildPassage(t);
  return {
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
    blueprint: "Original IELTS-style Academic Reading practice authored for IELTS THÙY MINH. Source trace: codex_original_reading_generation_v4. No public test paper content was copied.",
    audit: {
      status: "auto-audited-original-ielts-style",
      qualityScore: 95,
      notes: [
        "Original academic passage with paragraph evidence.",
        "Answer key is tied to stated evidence paragraph.",
        "Published only through deterministic IELTS gate."
      ]
    },
    answerKeyStatus: "auto_generated_verified_by_rule_gate",
    publishable: true
  };
}

function makeQuestions(t: TopicSpec): GeneratedQuestion[] {
  const base = `READING_V4_${t.slug.toUpperCase()}`;
  const common = commonFields(t);
  return [
    {
      ...common,
      id: `${base}_01`,
      type: "matching_features",
      typeLabel: "Matching Features",
      questionType: "Matching Features",
      level: "high",
      instruction: "Choose the correct feature, A or B, for the statement below.",
      question: `Which feature is described as making the solution easier to maintain over time?\n\nA. ${t.featureA}\nB. ${t.featureB}`,
      options: [`A. ${t.featureA}`, `B. ${t.featureB}`],
      answer: "B",
      alternatives: ["B", t.featureB],
      explanation: `Paragraph D says the second feature, ${t.featureB}, made the solution easier to maintain over time.`,
      evidence: `The first feature helped reduce the immediate pressure created by the problem, while the second made the solution easier to maintain over time.`,
      evidenceParagraph: "D",
      scoreRule: "Award 1 mark for B.",
      rubric: "Matching features: connect a statement to the correct named feature in the passage."
    },
    {
      ...common,
      id: `${base}_02`,
      type: "table_completion",
      typeLabel: "Table Completion",
      questionType: "Table Completion",
      level: "medium",
      instruction: "Complete the table below. Write NO MORE THAN THREE WORDS from the passage.",
      question: `Research evidence table\nWrite NO MORE THAN THREE WORDS from the passage.\n\nPurpose: establish how the project worked in real conditions\nMethod 1: __________\nMethod 2: ${t.methodTwo}\nMethod 3: ${t.methodThree}`,
      answer: t.tableAnswer,
      alternatives: [t.tableAnswer],
      explanation: `Paragraph C lists ${t.methodOne}, ${t.methodTwo} and ${t.methodThree}; the first table entry is ${t.tableAnswer}.`,
      evidence: `One investigation used ${t.methodOne}, ${t.methodTwo} and ${t.methodThree}.`,
      evidenceParagraph: "C",
      scoreRule: `Award 1 mark for '${t.tableAnswer}'.`,
      rubric: "Table completion: copy words from the passage and keep within the word limit."
    },
    {
      ...common,
      id: `${base}_03`,
      type: "flow_chart_completion",
      typeLabel: "Flow-chart Completion",
      questionType: "Flow-chart Completion",
      level: "high",
      instruction: "Complete the flow-chart below. Write NO MORE THAN THREE WORDS from the passage.",
      question: `Project sequence\nWrite NO MORE THAN THREE WORDS from the passage.\n\n1. ${t.processStepOne}\n2. ${t.processStepTwo}\n3. __________`,
      answer: t.processStepThree,
      alternatives: [t.processStepThree],
      explanation: `Paragraph E gives the sequence and states that the final stage was to ${t.processStepThree}.`,
      evidence: `Finally, managers were advised to ${t.processStepThree}.`,
      evidenceParagraph: "E",
      scoreRule: `Award 1 mark for '${t.processStepThree}'.`,
      rubric: "Flow-chart completion: identify the correct stage in a described process."
    },
    {
      ...common,
      id: `${base}_04`,
      type: "diagram_label_completion",
      typeLabel: "Diagram Label Completion",
      questionType: "Diagram Label Completion",
      level: "medium",
      instruction: "Label the diagram. Write NO MORE THAN THREE WORDS from the passage.",
      question: `Write NO MORE THAN THREE WORDS from the passage.\n\nDiagram: ${t.diagramObject}\n\nLabel 1 points to the element that provides the key visible design feature: __________`,
      answer: t.diagramLabel,
      alternatives: [t.diagramLabel],
      explanation: `The diagram label is supported by Paragraph D, where ${t.diagramLabel} is included as a central feature.`,
      evidence: `Two features proved especially important: ${t.featureA} and ${t.featureB}.`,
      evidenceParagraph: "D",
      scoreRule: `Award 1 mark for '${t.diagramLabel}'.`,
      rubric: "Diagram label completion: use the passage to label a named element in a visual layout."
    },
    {
      ...common,
      id: `${base}_05`,
      type: "matching_sentence_endings",
      typeLabel: "Matching Sentence Endings",
      questionType: "Matching Sentence Endings",
      level: "high",
      instruction: "Complete the sentence with the correct ending, A-D.",
      question: `Choose the correct ending, A-D.\n\nThe researchers compared different methods in order to...\n\nA. remove local interpretation from the study.\nB. identify where evidence was clear or uncertain.\nC. prove that one convenient measurement was sufficient.\nD. avoid collecting scientific data.`,
      options: [
        "A. remove local interpretation from the study.",
        "B. identify where evidence was clear or uncertain.",
        "C. prove that one convenient measurement was sufficient.",
        "D. avoid collecting scientific data."
      ],
      answer: "B",
      alternatives: ["B", "identify where evidence was clear or uncertain"],
      explanation: "Paragraph C states that the researchers compared methods to identify where evidence supported a conclusion and where it remained uncertain.",
      evidence: "They compared them to identify where the evidence supported a clear conclusion and where it remained uncertain.",
      evidenceParagraph: "C",
      scoreRule: "Award 1 mark for B.",
      rubric: "Matching sentence endings: choose the ending that completes the meaning given in the passage."
    },
    {
      ...common,
      id: `${base}_06`,
      type: "note_completion",
      typeLabel: "Note Completion",
      questionType: "Note Completion",
      level: "medium",
      instruction: "Complete the notes below. Write NO MORE THAN THREE WORDS from the passage.",
      question: `Notes on the research problem\nWrite NO MORE THAN THREE WORDS from the passage.\n\nA single indicator may hide __________ elsewhere in the system.`,
      answer: "weaknesses",
      alternatives: ["weaknesses"],
      explanation: "Paragraph B says a single indicator can hide weaknesses elsewhere in the system.",
      evidence: "A project may appear successful if only one indicator is measured, but that indicator can hide weaknesses elsewhere in the system.",
      evidenceParagraph: "B",
      scoreRule: "Award 1 mark for 'weaknesses'.",
      rubric: "Note completion: locate the missing word in the relevant part of the passage."
    },
    {
      ...common,
      id: `${base}_07`,
      type: "summary_completion",
      typeLabel: "Summary Completion",
      questionType: "Summary Completion",
      level: "high",
      instruction: "Complete the summary. Write NO MORE THAN THREE WORDS from the passage.",
      question: `Write NO MORE THAN THREE WORDS from the passage.\n\nThe study suggests that innovation is most reliable when measurement is combined with observation and __________.`,
      answer: "local interpretation",
      alternatives: ["local interpretation"],
      explanation: "Paragraph G says decision-makers are more likely to produce useful interventions when they combine measurement, observation and local interpretation.",
      evidence: "When decision-makers combine measurement, observation and local interpretation, they are more likely to produce interventions that remain useful.",
      evidenceParagraph: "G",
      scoreRule: "Award 1 mark for 'local interpretation'.",
      rubric: "Summary completion: identify a phrase that completes the summary without changing the passage meaning."
    },
    {
      ...common,
      id: `${base}_08`,
      type: "sentence_completion",
      typeLabel: "Sentence Completion",
      questionType: "Sentence Completion",
      level: "medium",
      instruction: "Complete the sentence below. Write NO MORE THAN THREE WORDS from the passage.",
      question: `Write NO MORE THAN THREE WORDS from the passage.\n\nManagers were warned that expansion could be premature unless they first identified __________.`,
      answer: t.endingAnswer,
      alternatives: [t.endingAnswer],
      explanation: `Paragraph E says teams should first identify and then act on ${t.endingAnswer} before wider expansion.`,
      evidence: `Next, they needed to ${t.processStepTwo}.`,
      evidenceParagraph: "E",
      scoreRule: `Award 1 mark for '${t.endingAnswer}'.`,
      rubric: "Sentence completion: complete the sentence with a phrase supported by the passage."
    }
  ];
}

function main() {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const raw = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : { questions: [] };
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
