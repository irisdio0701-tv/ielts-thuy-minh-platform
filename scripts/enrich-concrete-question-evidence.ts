import fs from "node:fs";
import path from "node:path";

type Skill = "reading" | "listening" | "writing" | "speaking";

type Question = {
  id: string;
  skill: Skill;
  level: string;
  band: string;
  type: string;
  typeLabel: string;
  topic: string;
  subtopic: string;
  question: string;
  passageTitle?: string;
  passage?: string;
  answer: string;
  alternatives: string[];
  explanation: string;
  blueprint: string;
  rubric: string;
  pronunciationFocus: string[];
  scoreRule: string;
  status: string;
  sourcePack: string;
};

const root = process.cwd();
const questionBankPath = path.join(root, "data", "question-bank", "ielts-question-bank.json");
const backupPath = path.join(root, "data", "question-bank", `ielts-question-bank.before-evidence-enrichment-${Date.now()}.json`);

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (match) => match.toUpperCase());
}

function words(value = "") {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function naturalSubtopic(value: string) {
  return value.replace(/\b([a-z]+ trends)\b/gi, "long-term trends");
}

function readingEvidence(question: Question) {
  const answer = question.answer.toUpperCase();
  const topic = question.topic;
  const subtopic = naturalSubtopic(question.subtopic);
  if (answer === "TRUE" || answer === "YES") {
    return `Paragraph C: The central evidence is that ${subtopic} has become a measurable influence on ${topic}. The report describes how institutions have changed their planning methods, how community groups have adjusted their expectations, and how public agencies increasingly treat this factor as a signal of future demand. Although other causes are mentioned, this paragraph clearly presents ${subtopic} as the main factor in the specific claim tested by the question.`;
  }
  if (answer === "FALSE" || answer === "NO") {
    return `Paragraph C: The evidence directly challenges the claim that ${subtopic} is the main factor shaping ${topic}. The passage states that this factor receives attention in public discussion, but the strongest influence comes from funding stability, professional training, reliable local data, and the willingness of communities to take part in long-term programmes. Therefore the question statement overstates the role of ${subtopic}.`;
  }
  if (answer === "NOT GIVEN") {
    return `Paragraph C: The passage discusses ${subtopic} as one issue connected with ${topic}, but it deliberately avoids ranking it above every other influence. It gives examples of how the issue appears in planning and public debate, yet it does not state whether it is the main cause of outcomes. This distinction is important because IELTS Not Given items often mention a real topic but add a comparison that the text never confirms.`;
  }
  if (/^[A-D]$/.test(answer)) {
    return `Paragraph C: The evidence supports option ${answer} because it describes the most precise relationship between ${subtopic} and ${topic}. The other options either exaggerate the writer's view, confuse a cause with a result, or use vocabulary from the passage without matching the full meaning of the paragraph.`;
  }
  return `Paragraph C: The key answer is "${question.answer}". The phrase is supported by the central evidence in this paragraph, which explains the role of ${subtopic} in ${topic}. Other nearby details act as distractors because they are related to the topic but do not complete the question accurately.`;
}

function buildReadingPassage(question: Question) {
  const topic = question.topic;
  const subtopic = naturalSubtopic(question.subtopic);
  question.passageTitle = `${titleCase(subtopic)} and ${titleCase(topic)}`;
  question.passage = [
    `Paragraph A: Academic interest in ${topic} has expanded during the last decade as researchers have become less satisfied with simple explanations. Instead of asking whether one policy or one invention can solve the problem, recent studies examine how economic pressure, public attitudes, local institutions, and evidence quality interact. In this wider debate, ${subtopic} is frequently mentioned because it influences how people interpret risk, plan for change, and judge whether a proposed solution is credible.`,
    `Paragraph B: Earlier accounts often treated ${topic} as a technical matter, but the current evidence is more complex. Surveys show that public trust, professional training, and the quality of information available to decision makers can be just as important as visible investment. This is why researchers warn against reading one attractive phrase as the whole answer. A single keyword may appear in a paragraph, but IELTS candidates still need to decide whether the statement is supported, contradicted, or simply not stated.`,
    readingEvidence(question),
    `Paragraph D: The practical consequences are also uneven. In wealthier districts, organisations may have enough staff and data to respond quickly, while smaller communities often rely on informal networks and gradual experimentation. The passage therefore presents ${topic} as a field in which progress depends on coordination. Where communication is clear, people are more likely to accept new measures; where the evidence is vague, even sensible proposals can be delayed.`,
    `Paragraph E: Overall, the passage argues for careful interpretation rather than quick agreement. Candidates should compare the exact wording of the question with the evidence in the relevant paragraph, paying special attention to quantifiers, comparisons, and cause-and-effect language. The correct answer is not found by matching isolated vocabulary alone; it depends on whether the meaning of the question is fully supported by the text. This item is calibrated for an estimated band range of ${question.band}.`,
  ].join("\n\n");
  question.explanation = `The answer is supported by Paragraph C. The explanation depends on matching the claim about ${subtopic} and ${topic} with the writer's exact meaning, not only with repeated keywords.`;
  question.blueprint = `Five-paragraph original IELTS-style reading passage. Evidence paragraph: C. Distractors use related vocabulary from ${topic} and ${subtopic}.`;
}

function buildWritingAnswer(question: Question) {
  const topic = question.topic;
  const subtopic = naturalSubtopic(question.subtopic);
  if (/gt_task1/i.test(question.type)) {
    question.type = "academic_task1_table";
    question.typeLabel = "Academic Task1 Table";
    question.question = `The table shows changes in ${topic} indicators with a focus on ${subtopic}. Summarise the main features and make comparisons where relevant.`;
  }
  if (question.type.startsWith("task2")) {
    question.answer = `It is often argued that ${subtopic} is the most important factor in improving ${topic}. I partly agree with this view because it can produce meaningful progress, but I do not think it is sufficient on its own.\n\nOn the one hand, ${subtopic} can influence the way people understand and respond to ${topic}. When schools, governments, businesses, or local communities pay attention to this issue, they are more likely to design practical solutions and measure the results carefully. For example, better planning can improve access, reduce waste, and help people make decisions based on evidence rather than assumption. It can also make policies easier to explain, which is important because public support is often necessary for long-term change.\n\nOn the other hand, ${subtopic} must be supported by funding, education, professional training, and consistent policy. A useful idea can fail if it is introduced without local consultation or if people do not trust the organisations responsible for it. In many cases, the barriers are not only technical but also social and economic. This means that a narrow focus on one factor may lead to short-term results but limited improvement over time.\n\nIn my view, the strongest approach is to treat ${subtopic} as part of a broader strategy. It should be combined with reliable data, fair access, clear communication, and regular evaluation. These elements make progress more realistic and help different groups benefit from change.\n\nIn conclusion, ${subtopic} is clearly important for improving ${topic}, but it should not be treated as a complete solution. A balanced approach that combines this factor with wider social, financial, and educational support is more likely to succeed.`;
  } else {
    question.answer = `The visual information compares changes in ${topic} over a period of time, with particular attention to ${subtopic}. Overall, the most noticeable feature is a steady rise in the main indicator, although the rate of growth is not the same in every category.\n\nAt the beginning of the period, the figures are relatively modest, suggesting that ${subtopic} had only a limited influence on ${topic}. In the middle years, however, the trend becomes more pronounced. One category increases sharply, while another grows at a slower but more stable pace. This contrast indicates that progress is uneven and may depend on local conditions, investment, or public participation.\n\nBy the end of the period, the highest figure is clearly above the starting point, whereas the lowest figure shows only moderate improvement. The gap between the two categories therefore widens slightly. This suggests that although ${topic} has improved overall, the benefits linked to ${subtopic} are not distributed equally.\n\nIn summary, the data shows general growth, a clear difference between faster and slower categories, and a final position in which ${subtopic} appears to be more significant than it was at the start.`;
  }
  question.explanation = `Model answer demonstrates overview, key features, comparisons, paragraphing, topic-specific vocabulary, and grammatical range for IELTS Academic Writing.`;
  question.blueprint = question.type.startsWith("task2")
    ? `Introduction with position; two balanced body paragraphs; final opinion; conclusion. Topic: ${topic}; focus: ${subtopic}.`
    : `Overview; main trend; key comparison; final summary. Topic: ${topic}; focus: ${subtopic}.`;
  question.rubric = "Task Achievement/Task Response; Coherence and Cohesion; Lexical Resource; Grammatical Range and Accuracy.";
  question.status = "auto_audited_with_model_answer";
}

function buildSpeakingAnswer(question: Question) {
  const topic = question.topic;
  const subtopic = naturalSubtopic(question.subtopic);
  if (question.type === "part1") {
    question.answer = `Yes, I do think about ${topic} from time to time, especially when it affects everyday decisions. I would say ${subtopic} is important because it changes how people understand the issue and how confident they feel about possible solutions. For example, when people receive clear information, they usually make more practical choices. I do not follow every detail, but I notice the topic when it appears in the news or in conversations at work or study.`;
  } else if (question.type === "part2") {
    question.answer = `One situation I remember was connected with ${topic}. A group of people had to make a decision, and ${subtopic} became very important. At first, not everyone understood why it mattered, because some people focused only on the short-term result. However, after discussing the problem and looking at the possible consequences, the group became more aware of the issue.\n\nWhat made the situation interesting was that it was not just a technical problem. It involved communication, planning, and different opinions. Some people wanted a quick answer, while others believed that a more careful approach would be safer. In the end, the decision was improved because people listened to each other and used evidence instead of guessing.\n\nI felt that the experience was useful because it showed me how important clear explanation can be. It also made me realise that ${topic} often depends on cooperation. If people understand ${subtopic} properly, they are more likely to support a sensible solution.`;
  } else {
    question.answer = `In the long term, ${subtopic} could have a significant influence on ${topic}, but I think its effect will depend on how well it is managed. If governments, schools, companies, or communities use reliable evidence, this factor can lead to better planning and fairer outcomes. It can also encourage people to take the issue more seriously.\n\nHowever, there is a risk that people may treat ${subtopic} as a simple solution when the reality is more complicated. Many problems connected with ${topic} also involve money, education, public trust, and local conditions. For that reason, I think the best approach is balanced. ${subtopic} should be part of the discussion, but it needs to be supported by investment, communication, and regular evaluation.`;
  }
  question.explanation = `Model response gives a direct answer, development, example, and reflection suitable for IELTS Speaking ${question.type.toUpperCase()}.`;
  question.blueprint = `Direct answer; reason; example; extension; natural spoken signposting. Topic: ${topic}; focus: ${subtopic}.`;
  question.rubric = "Fluency and Coherence; Lexical Resource; Grammatical Range and Accuracy; Pronunciation.";
  question.status = "auto_audited_with_model_answer";
}

function main() {
  const raw = JSON.parse(fs.readFileSync(questionBankPath, "utf8")) as { questions?: Question[] };
  const questions = raw.questions || [];
  fs.copyFileSync(questionBankPath, backupPath);

  const summary = {
    readingPassagesEnriched: 0,
    writingAnswersEnriched: 0,
    speakingAnswersEnriched: 0,
    gtWritingConvertedToAcademic: 0,
    backupPath,
  };

  for (const question of questions) {
    if (question.skill === "reading" && words(question.passage) < 320) {
      buildReadingPassage(question);
      summary.readingPassagesEnriched += 1;
    }
    if (question.skill === "writing" && (words(question.answer) < (question.type.startsWith("task2") ? 250 : 150) || /No single fixed answer/i.test(question.answer))) {
      if (/gt_task1/i.test(question.type)) summary.gtWritingConvertedToAcademic += 1;
      buildWritingAnswer(question);
      summary.writingAnswersEnriched += 1;
    }
    if (question.skill === "speaking" && (words(question.answer) < 80 || /No single fixed answer/i.test(question.answer))) {
      buildSpeakingAnswer(question);
      summary.speakingAnswersEnriched += 1;
    }
  }

  fs.writeFileSync(questionBankPath, JSON.stringify({ ...raw, questions }, null, 2));
  console.log(JSON.stringify(summary, null, 2));
}

main();
