import Link from "next/link";
import { notFound } from "next/navigation";
import { PracticeSubmissionPanel, type PracticeSubmissionRow } from "./PracticeSubmissionPanel";
import {
  getQuestionById,
  getQuestionReadiness,
  getMatchingHeadingsSet,
  getMatchingFeaturesSet,
  getMatchingInformationSet,
  getQuestionNeighbors,
  getQuestionSetById,
  getReadingAgreementSet,
  getSentenceCompletionSet,
  getSkillLabel,
} from "@/modules/question-bank/ieltsQuestionBank";
import { uiText } from "@/modules/shared/uiText";

type PracticeItem = NonNullable<ReturnType<typeof getQuestionById>>;
type AnswerSheetRow = {
  number: string;
  prompt: string;
  placeholder: string;
  options?: string[];
  correctAnswers: string[];
  explanation: string;
};

function questionNumberFromId(id: string) {
  const match = id.match(/_(\d{2})$/);
  return match ? String(Number(match[1])) : "1";
}

function answerPlaceholderForType(type: string) {
  if (type.includes("heading")) return "i-ix";
  if (type.includes("information")) return "A-G";
  if (type.includes("feature") || type.includes("matching")) return "A-J";
  if (type.includes("completion") || type.includes("short_answer")) return "Write your answer";
  if (type.includes("multiple_choice")) return "A, B, C, or D";
  return "Write your answer";
}

function cleanExamPrompt(text: string) {
  return text
    .replace(/^DRAFT\s+(READING|LISTENING|WRITING|SPEAKING)\s+PLAN\s*[—-]\s*/iu, "")
    .replace(/\s*Evidence:\s*.*$/isu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function extractOptionsFromQuestion(text: string) {
  const options = Array.from(text.matchAll(/(?:^|\n)\s*([A-D])[\).]\s+([^\n]+)/gu))
    .map((match) => ({ letter: match[1], label: match[2].trim() }));
  return options.length >= 2 ? options : [];
}

function optionsForItem(item: PracticeItem) {
  const type = item.type.toLowerCase();
  if (type.includes("yes_no")) return ["YES", "NO", "NOT GIVEN"];
  if (type.includes("true_false")) return ["TRUE", "FALSE", "NOT GIVEN"];
  if (type.includes("heading")) return ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix"];
  if (type.includes("information")) return ["A", "B", "C", "D", "E", "F", "G"];
  if (type.includes("feature") || type.includes("matching")) return ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
  if (type.includes("multiple_choice")) {
    const extracted = extractOptionsFromQuestion(item.question).map((option) => option.letter);
    return extracted.length ? extracted : ["A", "B", "C", "D"];
  }
  return undefined;
}

function questionRangeLabel(questionSet: PracticeItem[]) {
  const numbers = questionSet.map((question) => Number(questionNumberFromId(question.id))).filter(Number.isFinite);
  if (!numbers.length) return "1";
  const first = Math.min(...numbers);
  const last = Math.max(...numbers);
  return first === last ? String(first) : `${first}-${last}`;
}

function paperInstructionFor(item: PracticeItem) {
  const type = item.type.toLowerCase();
  if (item.skill === "listening") {
    if (type.includes("multiple_choice")) return "Choose the correct letter, A, B, C or D.";
    if (type.includes("matching")) return "Match each item with the correct option. Write the correct letter in the answer boxes.";
    return "Complete the form, notes, table, flow-chart or summary below. Write ONE WORD AND/OR A NUMBER for each answer.";
  }
  if (type.includes("yes_no")) return "Do the following statements agree with the views of the writer? Write YES, NO or NOT GIVEN.";
  if (type.includes("true_false")) return "Do the following statements agree with the information given in the text? Write TRUE, FALSE or NOT GIVEN.";
  if (type.includes("heading")) return "Choose the correct heading for each section from the list of headings.";
  if (type.includes("information")) return "Which section contains the following information? Write the correct letter.";
  if (type.includes("feature") || type.includes("matching")) return "Match each statement with the correct option. You may use any letter more than once.";
  if (type.includes("completion")) return "Complete the sentences below. Use words from the passage.";
  return "Answer the questions below using information from the passage.";
}

function buildAnswerSheetRows({
  item,
  questionSet,
  agreementSet,
  isYesNoNotGiven,
  matchingHeadingsSet,
  matchingInformationSet,
  matchingFeaturesSet,
  sentenceCompletionSet,
}: {
  item: PracticeItem;
  questionSet: PracticeItem[];
  agreementSet: ReturnType<typeof getReadingAgreementSet>;
  isYesNoNotGiven: boolean;
  matchingHeadingsSet: ReturnType<typeof getMatchingHeadingsSet>;
  matchingInformationSet: ReturnType<typeof getMatchingInformationSet>;
  matchingFeaturesSet: ReturnType<typeof getMatchingFeaturesSet>;
  sentenceCompletionSet: ReturnType<typeof getSentenceCompletionSet>;
}): AnswerSheetRow[] {
  if (questionSet.length > 1) {
    return questionSet.map((question) => ({
      number: questionNumberFromId(question.id),
      prompt: cleanExamPrompt(question.question),
      placeholder: answerPlaceholderForType(question.type),
      options: optionsForItem(question),
      correctAnswers: [question.answer, ...question.alternatives].filter(Boolean),
      explanation: question.explanation || question.blueprint || "Review the evidence and answer key explanation.",
    }));
  }

  if (sentenceCompletionSet) {
    return sentenceCompletionSet.sentences.map((sentence) => ({
      number: String(sentence.number),
      prompt: sentence.sentence,
      placeholder: sentenceCompletionSet.wordLimit.replace(/^Choose\s+/i, ""),
      correctAnswers: [sentence.answer],
      explanation: `The answer must be taken from the passage and respect the word limit: ${sentenceCompletionSet.wordLimit}.`,
    }));
  }

  if (matchingFeaturesSet) {
    return matchingFeaturesSet.statements.map((statement) => ({
      number: String(statement.number),
      prompt: statement.statement,
      placeholder: "A-J",
      correctAnswers: [statement.answer],
      explanation: "Match the statement to the option that is supported by the passage evidence.",
    }));
  }

  if (matchingInformationSet) {
    return matchingInformationSet.statements.map((statement) => ({
      number: String(statement.number),
      prompt: statement.statement,
      placeholder: "A-G",
      correctAnswers: [statement.answer],
      explanation: "Scan the passage sections and choose the section containing the stated information.",
    }));
  }

  if (matchingHeadingsSet) {
    return matchingHeadingsSet.sections.map((section, index) => ({
      number: String(index + 1),
      prompt: `Section ${section.section}`,
      placeholder: "i-ix",
      correctAnswers: [section.answer],
      explanation: "The correct heading should capture the main idea of the whole section, not just one detail.",
    }));
  }

  if (agreementSet.length) {
    const options = isYesNoNotGiven ? ["YES", "NO", "NOT GIVEN"] : ["TRUE", "FALSE", "NOT GIVEN"];
    return agreementSet.map((statement, index) => ({
      number: String(index + 1),
      prompt: statement.question,
      placeholder: options.join(" / "),
      options,
      correctAnswers: [statement.answer],
      explanation: "Check whether the statement agrees, contradicts, or is not stated in the text.",
    }));
  }

  if (item.type.includes("multiple_choice")) {
    return [{
      number: questionNumberFromId(item.id),
      prompt: item.question,
      placeholder: "A-D",
      options: ["A", "B", "C", "D"],
      correctAnswers: [item.answer, ...item.alternatives].filter(Boolean),
      explanation: item.explanation || "Compare each option with the evidence before choosing the answer.",
    }];
  }

  return [{
    number: questionNumberFromId(item.id),
    prompt: item.question,
    placeholder: answerPlaceholderForType(item.type),
    correctAnswers: [item.answer, ...item.alternatives].filter(Boolean),
    explanation: item.explanation || item.blueprint || "Review the evidence and answer key explanation.",
  }];
}

function writingTaskMeta(item: PracticeItem) {
  const type = item.type.toLowerCase();
  const isTask1 = type.includes("task1") || type.includes("letter") || type.includes("graph") || type.includes("chart") || type.includes("table") || type.includes("map") || type.includes("process");
  const examModule = type.includes("letter") || item.topic.toLowerCase().includes("general") ? "General Training" : "Academic";
  return {
    task: isTask1 ? "Writing Task 1" : "Writing Task 2",
    module: examModule,
    minutes: isTask1 ? "20 minutes recommended" : "40 minutes recommended",
    minimumWords: isTask1 ? "at least 150 words" : "at least 250 words",
  };
}

function speakingPartMeta(item: PracticeItem) {
  const type = item.type.toLowerCase();
  if (type.includes("part2")) {
    return {
      part: "Speaking Part 2",
      timing: "1 minute preparation + 1-2 minutes speaking",
      instruction: "You will be given a cue card. Make notes, then speak continuously until the examiner stops you.",
    };
  }
  if (type.includes("part3")) {
    return {
      part: "Speaking Part 3",
      timing: "4-5 minutes discussion",
      instruction: "Answer in extended, analytical responses. Support your ideas with reasons and examples.",
    };
  }
  return {
    part: "Speaking Part 1",
    timing: "4-5 minutes interview",
    instruction: "Give natural, direct answers. Add one or two details, but do not memorise long speeches.",
  };
}

function IeltsWritingAnswerBooklet({ item }: { item: PracticeItem }) {
  const meta = writingTaskMeta(item);
  return (
    <section className="ielts-writing-booklet" aria-label="IELTS Writing answer booklet">
      <div className="ielts-sheet-header">
        <div>
          <p className="sheet-label">IELTS-style Writing Answer Booklet</p>
          <h2>{meta.module} {meta.task}</h2>
        </div>
        <div className="sheet-module">{meta.minutes}</div>
      </div>
      <div className="ielts-candidate-strip">
        <span>Candidate No. __________</span>
        <span>Task: {meta.task}</span>
        <span>Minimum: {meta.minimumWords}</span>
        <span>Time spent ________</span>
      </div>
      <div className="writing-task-box">
        <p className="sheet-label">Task prompt</p>
        <p>{item.question}</p>
      </div>
      <label className="writing-plan-box">
        <span>Planning notes (not assessed)</span>
        <textarea placeholder="Plan your overview, main ideas, examples, and paragraph order here." />
      </label>
      <div className="writing-rubric-strip">
        <span>Task Achievement/Response</span>
        <span>Coherence and Cohesion</span>
        <span>Lexical Resource</span>
        <span>Grammar Range and Accuracy</span>
      </div>
    </section>
  );
}

function IeltsSpeakingTestForm({ item }: { item: PracticeItem }) {
  const meta = speakingPartMeta(item);
  return (
    <section className="ielts-speaking-form" aria-label="IELTS Speaking test form">
      <div className="ielts-sheet-header">
        <div>
          <p className="sheet-label">IELTS-style Speaking Test</p>
          <h2>{meta.part}</h2>
        </div>
        <div className="sheet-module">{meta.timing}</div>
      </div>
      <div className="speaking-examiner-card">
        <p className="sheet-label">Examiner prompt</p>
        <p>{item.question}</p>
      </div>
      <p className="ielts-sheet-instruction">{meta.instruction}</p>
      {meta.part === "Speaking Part 2" ? (
        <label className="speaking-note-card">
          <span>Candidate notes - 1 minute preparation</span>
          <textarea placeholder="Write short keywords only. Do not write a full script." />
        </label>
      ) : null}
      <div className="writing-rubric-strip speaking">
        <span>Fluency and Coherence</span>
        <span>Lexical Resource</span>
        <span>Grammar Range and Accuracy</span>
        <span>Pronunciation</span>
      </div>
    </section>
  );
}

function IeltsOptionList({ item }: { item: PracticeItem }) {
  const options = extractOptionsFromQuestion(item.question);
  if (!options.length) return null;
  return (
    <ol className="ielts-paper-options" type="A">
      {options.map((option) => (
        <li key={option.letter}>
          <strong>{option.letter}</strong>
          <span>{option.label}</span>
        </li>
      ))}
    </ol>
  );
}

function IeltsPaperQuestionRow({ item }: { item: PracticeItem }) {
  const number = questionNumberFromId(item.id);
  return (
    <tr>
      <td className="ielts-paper-number">{number}</td>
      <td>
        <p>{cleanExamPrompt(item.question)}</p>
        <IeltsOptionList item={item} />
      </td>
      <td className="ielts-paper-blank-cell">
        <span>{number}. ____________________</span>
      </td>
    </tr>
  );
}

function isTvProgrammeForm(item: PracticeItem, questionSet: PracticeItem[]) {
  return item.id.startsWith("LISTENING_TILT_000001_")
    && questionSet.length === 6
    && item.audioScript?.includes("TV Programs");
}

function IeltsTvProgrammeForm() {
  return (
    <table className="ielts-paper-table ielts-programme-table">
      <thead>
        <tr>
          <th>TV Channels</th>
          <th>Time</th>
          <th>Name of the Programme</th>
          <th>Content of the Programme</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>BBC 1</td>
          <td>8:00</td>
          <td>Face to Face</td>
          <td>Talk to an American writer</td>
        </tr>
        <tr>
          <td>BBC 1</td>
          <td>9:00</td>
          <td><strong>1.</strong> ____________________</td>
          <td>Titanic</td>
        </tr>
        <tr>
          <td>BBC 2</td>
          <td><strong>2.</strong> ____________________</td>
          <td>Sports</td>
          <td>Live coverage of <strong>3.</strong> ____________________</td>
        </tr>
        <tr>
          <td>BBC 2</td>
          <td>10:00</td>
          <td><strong>4.</strong> ____________________</td>
          <td>Talk about elephants in Africa</td>
        </tr>
        <tr>
          <td><strong>5.</strong> ____________________</td>
          <td>10:15</td>
          <td>Sounds Around</td>
          <td>Life and music of Ian Sibelius</td>
        </tr>
        <tr>
          <td>Channel 4</td>
          <td><strong>6.</strong> ____________________</td>
          <td>Holidays</td>
          <td>Holidays in China</td>
        </tr>
      </tbody>
    </table>
  );
}

function IeltsListeningCompletionLayout({ item, questionSet }: { item: PracticeItem; questionSet: PracticeItem[] }) {
  const type = item.type.toLowerCase();
  const title = type.includes("note")
    ? "Notes"
    : type.includes("table")
      ? "Table"
      : type.includes("sentence")
        ? "Sentence Completion"
        : type.includes("short_answer")
          ? "Short-answer Questions"
          : "Form Completion";
  return (
    <div className="ielts-listening-completion-layout">
      <div className="ielts-listening-form-title">
        <h3>{title}</h3>
        <p>Complete the gaps while you listen. Keep spelling, numbers, and word limits exact.</p>
      </div>
      <table className="ielts-paper-table ielts-completion-table">
        <thead>
          <tr>
            <th>Question</th>
            <th>Information from the recording</th>
            <th>Your answer</th>
          </tr>
        </thead>
        <tbody>
          {questionSet.map((question) => {
            const number = questionNumberFromId(question.id);
            return (
              <tr key={question.id}>
                <td className="ielts-paper-number">{number}</td>
                <td>{cleanExamPrompt(question.question)}</td>
                <td className="ielts-paper-blank-cell"><span>{number}. ____________________</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function IeltsListeningMapOrPlanLayout({ questionSet }: { questionSet: PracticeItem[] }) {
  return (
    <div className="ielts-map-plan-layout">
      <div className="ielts-map-placeholder" aria-label="IELTS map or plan labelling diagram">
        <h3>Plan / Map</h3>
        <p>Use the recording to label each numbered position.</p>
        <div className="map-grid">
          {questionSet.map((question) => (
            <span key={question.id}>{questionNumberFromId(question.id)}</span>
          ))}
        </div>
      </div>
      <table className="ielts-paper-table">
        <thead>
          <tr>
            <th>Question</th>
            <th>Label / location clue</th>
            <th>Answer</th>
          </tr>
        </thead>
        <tbody>
          {questionSet.map((question) => (
            <IeltsPaperQuestionRow item={question} key={question.id} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function IeltsListeningMatchingLayout({ questionSet }: { questionSet: PracticeItem[] }) {
  return (
    <div className="ielts-listening-matching-layout">
      <p className="ielts-paper-note">
        Listen for paraphrases. Write the correct letter in the answer box. Some options may not be used.
      </p>
      <table className="ielts-paper-table">
        <thead>
          <tr>
            <th>Question</th>
            <th>Prompt</th>
            <th>Answer box</th>
          </tr>
        </thead>
        <tbody>
          {questionSet.map((question) => (
            <IeltsPaperQuestionRow item={question} key={question.id} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function IeltsListeningQuestionPaper({
  item,
  questionSet,
}: {
  item: PracticeItem;
  questionSet: PracticeItem[];
}) {
  const type = item.type.toLowerCase();
  const isCompletion = /form|note|table|flow|summary|sentence|short_answer/u.test(type);
  const isMapOrPlan = /map|plan/u.test(type);
  const isMatching = /matching|classification/u.test(type);
  return (
    <section className="ielts-test-paper ielts-listening-paper" aria-label="IELTS Listening question paper">
      <div className="ielts-paper-heading">
        <p>LISTENING</p>
        <h2>Questions {questionRangeLabel(questionSet)}</h2>
      </div>
      <p className="ielts-paper-instruction">
        <em>{paperInstructionFor(item)}</em>
      </p>
      <p className="ielts-paper-note">
        You will hear the recording once in mock-test mode. Write your answers in the boxes provided.
      </p>
      {isTvProgrammeForm(item, questionSet) ? (
        <IeltsTvProgrammeForm />
      ) : isMapOrPlan ? (
        <IeltsListeningMapOrPlanLayout questionSet={questionSet} />
      ) : isMatching ? (
        <IeltsListeningMatchingLayout questionSet={questionSet} />
      ) : isCompletion ? (
        <IeltsListeningCompletionLayout item={item} questionSet={questionSet} />
      ) : (
        <table className="ielts-paper-table">
        <thead>
          <tr>
            <th>Question</th>
            <th>Information in the recording</th>
            <th>Answer box</th>
          </tr>
        </thead>
        <tbody>
          {questionSet.map((question) => (
            <IeltsPaperQuestionRow item={question} key={question.id} />
          ))}
        </tbody>
        </table>
      )}
    </section>
  );
}

function IeltsReadingQuestionPaper({
  item,
  questionSet,
}: {
  item: PracticeItem;
  questionSet: PracticeItem[];
}) {
  const type = item.type.toLowerCase();
  const isAgreement = type.includes("true_false") || type.includes("yes_no");
  const isYesNo = type.includes("yes_no");
  const isMatching = type.includes("matching") || type.includes("heading") || type.includes("information") || type.includes("feature");

  return (
    <section className="ielts-test-paper ielts-reading-paper" aria-label="IELTS Reading question paper">
      <div className="ielts-paper-heading">
        <p>READING</p>
        <h2>Questions {questionRangeLabel(questionSet)}</h2>
      </div>
      <p className="ielts-paper-instruction">
        <em>{paperInstructionFor(item)}</em>
      </p>
      {isAgreement ? (
        <div className="ielts-agreement-paper">
          <div className="agreement-rules compact">
            {isYesNo ? (
              <>
                <p><strong>YES</strong> if the statement agrees with the views of the writer</p>
                <p><strong>NO</strong> if the statement contradicts the views of the writer</p>
                <p><strong>NOT GIVEN</strong> if it is impossible to say what the writer thinks about this</p>
              </>
            ) : (
              <>
                <p><strong>TRUE</strong> if the statement agrees with the information</p>
                <p><strong>FALSE</strong> if the statement contradicts the information</p>
                <p><strong>NOT GIVEN</strong> if there is no information on this</p>
              </>
            )}
          </div>
          <ol className="ielts-reading-question-list agreement">
            {questionSet.map((question) => (
              <li key={question.id}>
                <span className="ielts-paper-number">{questionNumberFromId(question.id)}</span>
                <div>
                  <p>{cleanExamPrompt(question.question)}</p>
                  <div className="ielts-paper-answer-line">{isYesNo ? "YES / NO / NOT GIVEN" : "TRUE / FALSE / NOT GIVEN"}: ____________________</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : isMatching ? (
        <div className="ielts-matching-paper">
          <p className="ielts-paper-note">Read the passage carefully. Match each numbered item with the correct letter or heading. Some options may not be used.</p>
          <table className="ielts-paper-table ielts-matching-table">
            <thead>
              <tr>
                <th>Question</th>
                <th>Statement / Section</th>
                <th>Answer</th>
              </tr>
            </thead>
            <tbody>
              {questionSet.map((question) => (
                <tr key={question.id}>
                  <td className="ielts-paper-number">{questionNumberFromId(question.id)}</td>
                  <td>{cleanExamPrompt(question.question)}</td>
                  <td className="ielts-paper-blank-cell"><span>____________</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ol className="ielts-reading-question-list">
          {questionSet.map((question) => (
            <li key={question.id}>
              <span className="ielts-paper-number">{questionNumberFromId(question.id)}</span>
              <div>
                <p>{cleanExamPrompt(question.question)}</p>
                <IeltsOptionList item={question} />
                <div className="ielts-paper-answer-line">Answer: ____________________</div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function IeltsQuestionPaper({
  item,
  questionSet,
}: {
  item: PracticeItem;
  questionSet: PracticeItem[];
}) {
  if (item.skill === "listening") return <IeltsListeningQuestionPaper item={item} questionSet={questionSet} />;
  if (item.skill === "reading") return <IeltsReadingQuestionPaper item={item} questionSet={questionSet} />;
  return null;
}

function IeltsSkillResponsePanel({ item, rows }: { item: PracticeItem; rows: AnswerSheetRow[] }) {
  const submissionRows: PracticeSubmissionRow[] = rows.map((row) => ({
    number: row.number,
    prompt: row.prompt,
    placeholder: row.placeholder,
    options: row.options,
  }));
  return (
    <>
      {item.skill === "writing" ? <IeltsWritingAnswerBooklet item={item} /> : null}
      {item.skill === "speaking" ? <IeltsSpeakingTestForm item={item} /> : null}
      <PracticeSubmissionPanel
        prompt={item.question}
        questionId={item.id}
        rows={submissionRows}
        skill={item.skill}
      />
    </>
  );
}

export default function PracticeQuestionPage({ params }: { params: { id: string } }) {
  const item = getQuestionById(decodeURIComponent(params.id));
  if (!item) notFound();
  const readiness = getQuestionReadiness(item);
  if (!readiness.ready) {
    return (
      <>
        <section className="practice-hero">
          <div>
            <p className="kicker">IELTS Quality Gate</p>
            <h1>Practice item awaiting review</h1>
          </div>
          <Link className="button secondary" href={`/question-bank?skill=${item.skill}`}>
            {uiText.actions.backToQuestionBank}
          </Link>
        </section>

        <section className="practice-layout">
          <article className="practice-question-card ielts-blocked-practice">
            <div className="badge-list">
              <span className="badge sapphire">{getSkillLabel(item.skill)}</span>
              <span className="badge amber">{item.level}</span>
              <span className="badge">Blocked from student practice</span>
            </div>
            <h2>This item is not ready for IELTS-style practice yet.</h2>
            <p>
              The platform has blocked this item because the question, answer key, passage,
              transcript, or audio evidence is not strong enough for a realistic IELTS practice experience.
            </p>
            <ul className="ielts-readiness-list">
              {readiness.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <Link className="button" href={`/question-bank?skill=${item.skill}`}>
              Choose a reviewed {getSkillLabel(item.skill)} item
            </Link>
          </article>
        </section>
      </>
    );
  }
  const neighbors = getQuestionNeighbors(item.id);  const agreementSet = getReadingAgreementSet(item.id);
  const isAgreementQuestion = agreementSet.length > 0;
  const isYesNoNotGiven = item.type === "yes_no_not_given";
  const matchingHeadingsSet = getMatchingHeadingsSet(item.id);
  const matchingInformationSet = getMatchingInformationSet(item.id);
  const matchingFeaturesSet = getMatchingFeaturesSet(item.id);
  const sentenceCompletionSet = getSentenceCompletionSet(item.id);
  const questionSet = getQuestionSetById(item.id);
  const answerSheetRows = buildAnswerSheetRows({
    item,
    questionSet,
    agreementSet,
    isYesNoNotGiven,
    matchingHeadingsSet,
    matchingInformationSet,
    matchingFeaturesSet,
    sentenceCompletionSet,
  });

  return (
    <>
      <section className="practice-hero">
        <div>
          <p className="kicker">{uiText.practice.eyebrow}</p>
          <h1>{item.typeLabel}</h1>
        </div>
        <Link className="button secondary" href={`/question-bank?skill=${item.skill}`}>
          {uiText.actions.backToQuestionBank}
        </Link>
      </section>

      <section className="practice-layout reading-test-layout">
        <article className="practice-question-card">
          <div className="badge-list">
            <span className="badge sapphire">{getSkillLabel(item.skill)}</span>
            <span className="badge amber">{item.level}</span>
            <span className="badge green">Ready for learners</span>
          </div>
          <h2>{uiText.practice.question}</h2>

          {item.skill === "listening" ? (
            <section className="reading-passage-card" aria-label="Listening audio player">
              <p className="kicker">Listening Audio</p>
              <h3>{item.audioPath ? "Audio is ready" : "Audio is not available yet"}</h3>
              {item.audioPath ? (
                <audio controls preload="metadata" src={item.audioPath} style={{ width: "100%" }} />
              ) : (
                <p>This Listening item is waiting for OpenAI TTS rendering and teacher verification.</p>
              )}
            </section>
          ) : null}

          {item.passage ? (
            <section className="reading-passage-card" aria-label="Reading passage">
              <p className="kicker">{uiText.practice.readingPassage}</p>
              <h3>{item.passageTitle ?? "IELTS Reading Passage"}</h3>
              <div className="reading-passage-text">
                {item.passage.split("\n\n").map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ) : null}

          <IeltsQuestionPaper item={item} questionSet={questionSet} />

          {item.skill === "reading" || item.skill === "listening" ? null : sentenceCompletionSet ? (
            <section className="sentence-completion-card" aria-label="IELTS sentence completion format">
              <p className="kicker">Overview of Sentence Completion in IELTS Reading</p>
              <h2>Sentence Completion</h2>
              <p>
                Sentence Completion requires test takers to find appropriate words from the passage
                to complete unfinished sentences. This task checks accurate information retrieval,
                grammar, and word-limit control.
              </p>
              <div className="sentence-instruction-box">
                <p><em>{sentenceCompletionSet.instruction}</em></p>
                <p><strong>{sentenceCompletionSet.wordLimit}</strong></p>
                <p><em>{sentenceCompletionSet.answerSheet}</em></p>
              </div>
              <ol className="sentence-completion-list">
                {sentenceCompletionSet.sentences.map((sentence) => (
                  <li key={sentence.number}>
                    <span>{sentence.sentence}</span>
                    <input aria-label={`Question ${sentence.number} answer`} placeholder="Your answer" />
                  </li>
                ))}
              </ol>
              <details className="sentence-strategy" open>
                <summary>Steps to Answer Sentence Completion Questions</summary>
                {sentenceCompletionSet.steps.map((step) => (
                  <div className="strategy-step" key={step.title}>
                    <h3>{step.title}</h3>
                    <p>{step.detail}</p>
                  </div>
                ))}
              </details>
            </section>
          ) : matchingFeaturesSet ? (
            <section className="matching-features-card" aria-label="IELTS matching features format">
              <p className="kicker">Questions 34-40</p>
              <h2>Matching Features</h2>
              <p><em>Look at the following statements and the list below.</em></p>
              <p><strong>Match each statement with the correct option, A-J.</strong></p>
              <p><em>Write the correct letter, A-J, in boxes 34-40 on your answer sheet.</em></p>
              <p><strong>NB</strong> You may use any letter more than once.</p>
              <ol className="matching-feature-statements">
                {matchingFeaturesSet.statements.map((statement) => (
                  <li key={statement.number}>
                    <span>{statement.statement}</span>
                    <input aria-label={`Question ${statement.number} answer`} placeholder="A-J" />
                  </li>
                ))}
              </ol>
              <div className="feature-list-box">
                <h3>List of Options</h3>
                <ul>
                  {matchingFeaturesSet.features.map(([letter, label]) => (
                    <li key={letter}><strong>{letter}</strong> {label}</li>
                  ))}
                </ul>
              </div>
              <div className="matching-feature-steps">
                <h3>Steps to Complete Matching Features Questions</h3>
                {matchingFeaturesSet.steps.map((step) => (
                  <div className="strategy-step" key={step.title}>
                    <h4>{step.title}</h4>
                    <p>{step.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : matchingInformationSet ? (
            <section className="matching-information-card" aria-label="IELTS matching information format">
              <p className="kicker">Questions 14-17</p>
              <h2>Matching Information</h2>
              <p>Reading Passage 2 has seven sections, <strong>A-G</strong>.</p>
              <p>Which section contains the following information?</p>
              <p><em>Write the correct letter, A-G, in boxes 14-17 on your answer sheet.</em></p>
              <p><strong>NB</strong> You may use any letter more than once.</p>
              <ol className="matching-info-statements">
                {matchingInformationSet.statements.map((statement) => (
                  <li key={statement.number}>
                    <span>{statement.statement}</span>
                    <input aria-label={`Question ${statement.number} answer`} placeholder="A-G" />
                  </li>
                ))}
              </ol>
              <div className="matching-info-skills">
                <h3>Reading Skills</h3>
                <p>This type of question tests a variety of reading skills:</p>
                <ol>
                  {matchingInformationSet.skills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ol>
                <h3>Skimming</h3>
                <p>First skim the passage to get the general meaning of each paragraph.</p>
                <h3>Scanning</h3>
                <p>Scan for specific words, synonyms, paraphrases, and carrier nouns within the paragraphs.</p>
              </div>
            </section>
          ) : matchingHeadingsSet ? (
            <section className="matching-headings-card" aria-label="IELTS matching headings format">
              <p className="kicker">IELTS Reading</p>
              <h2>Matching Headings</h2>
              <p className="matching-instruction">
                Choose the correct heading for each section from the list of headings below.
                Write the correct number i-ix in boxes 1-{matchingHeadingsSet.sections.length}
                on your answer sheet.
              </p>
              <div className="headings-list-box">
                <h3>List of Headings</h3>
                <ol type="i">
                  {matchingHeadingsSet.headings.map((heading) => (
                    <li key={heading}>{heading}</li>
                  ))}
                </ol>
              </div>
              <ol className="matching-section-list">
                {matchingHeadingsSet.sections.map((section) => (
                  <li key={section.section}>
                    <span>Section {section.section}</span>
                    <input aria-label={`Section ${section.section} answer`} placeholder="i-ix" />
                  </li>
                ))}
              </ol>
              <div className="matching-example">
                <strong>Example</strong>
                <span>Section {matchingHeadingsSet.example.section}</span>
                <b>{matchingHeadingsSet.example.answer}</b>
              </div>
              <details className="matching-strategy" open>
                <summary>Strategy 1 - Read Text First, Then Headings</summary>
                <ol>
                  {matchingHeadingsSet.strategy.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </details>
            </section>
          ) : isAgreementQuestion ? (
            <section className="agreement-question-card" aria-label="IELTS agreement question format">
              <p className="kicker">IELTS Reading</p>
              <h2>{isYesNoNotGiven ? "Yes, No, Not Given Questions" : "True, False, Not Given Questions"}</h2>
              <p className="agreement-intro">
                {isYesNoNotGiven
                  ? "Do the following statements agree with the views of the writer in the Reading Passage?"
                  : "Do the following statements agree with the information given in the text?"}
              </p>
              <p className="agreement-write-line">
                In boxes 1-{agreementSet.length} on your answer sheet, write
              </p>
              <dl className="agreement-rules">
                {isYesNoNotGiven ? (
                  <>
                    <div><dt>YES</dt><dd>if the statement agrees with the views of the writer</dd></div>
                    <div><dt>NO</dt><dd>if the statement contradicts what the writer thinks</dd></div>
                    <div><dt>NOT GIVEN</dt><dd>if it is impossible to know what the writer&apos;s point of view is</dd></div>
                  </>
                ) : (
                  <>
                    <div><dt>TRUE</dt><dd>if the statement agrees with the information</dd></div>
                    <div><dt>FALSE</dt><dd>if the statement contradicts the information</dd></div>
                    <div><dt>NOT GIVEN</dt><dd>if there is no information on this</dd></div>
                  </>
                )}
              </dl>
              <ol className="agreement-statements">
                {agreementSet.map((statement) => (
                  <li className={statement.id === item.id ? "current" : ""} key={statement.id}>
                    <span>{statement.question}</span>
                    {statement.id === item.id ? <strong>Current question</strong> : null}
                  </li>
                ))}
              </ol>
              {isYesNoNotGiven ? (
                <div className="agreement-tip">
                  <strong>Strategy note:</strong> YES/NO/NOT GIVEN checks opinions, views, or beliefs.
                  TRUE/FALSE/NOT GIVEN checks factual information in the text.
                </div>
              ) : null}
            </section>
          ) : (
            <p className="practice-question-text">{item.question}</p>
          )}

          <IeltsSkillResponsePanel item={item} rows={answerSheetRows} />

          <div className="btn-row">
            {neighbors.next ? (
              <Link className="button secondary" href={`/question-bank/practice/${encodeURIComponent(neighbors.next.id)}`}>
                {uiText.actions.nextQuestion}
              </Link>
            ) : null}
          </div>
        </article>

        <aside className="practice-side">
          <div className="practice-nav-card">
            <h3>Exam-safe feedback</h3>
            <p>
              Submit your answers to reveal scoring, accepted answers, explanations, and AI-supported feedback.
              Answer keys are hidden before submission to keep practice exam-safe.
            </p>
            <p><strong>Before submission:</strong> no answer key, transcript, model answer, internal verification, or evidence metadata is displayed.</p>
            <p><strong>After submission:</strong> review material unlocks according to the skill policy.</p>
          </div>

          <div className="practice-nav-card">
            <h3>{uiText.practice.navigation}</h3>
            <div className="btn-row">
              {neighbors.previous ? (
                <Link className="button secondary" href={`/question-bank/practice/${encodeURIComponent(neighbors.previous.id)}`}>
                  {uiText.actions.previousQuestion}
                </Link>
              ) : null}
              {neighbors.next ? (
                <Link className="button" href={`/question-bank/practice/${encodeURIComponent(neighbors.next.id)}`}>
                  {uiText.actions.nextQuestion}
                </Link>
              ) : null}
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}


