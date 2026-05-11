import type { ContentItem } from "./types";
import { isStudentVisible } from "./contentLifecycle";

export const sampleContent: ContentItem[] = [
  {
    id: "READ_Q_0001",
    contentType: "reading_question",
    skill: "reading",
    title: "T/F/NG: Urban Gardens",
    topic: "environment",
    difficulty: "medium",
    questionType: "true_false_not_given",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Teacher approved sample for demo.",
    payload: {
      passageTitle: "Urban Gardens",
      passageText: "The first rooftop garden project expanded in its first year, but the report did not mention whether it made a profit.",
      questionText: "The first rooftop garden was profitable within one year.",
      correctAnswer: "NOT GIVEN",
      acceptableAnswers: ["NOT GIVEN", "NG"],
      explanation: "The passage mentions expansion, but profitability is never stated.",
      evidence: "expanded in its first year, but the report did not mention whether it made a profit",
      questionType: "true_false_not_given"
    }
  },
  {
    id: "READ_Q_0002",
    contentType: "reading_question",
    skill: "reading",
    title: "Sentence completion: Urban Gardens",
    topic: "environment",
    difficulty: "medium",
    questionType: "sentence_completion",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Has answer key, word limit, and evidence.",
    payload: {
      passageTitle: "Urban Gardens",
      passageText: "Volunteers used recycled containers to reduce costs and make the gardens easier to move.",
      questionText: "Volunteers used recycled ____ to reduce costs.",
      correctAnswer: "containers",
      acceptableAnswers: ["containers"],
      wordLimitMax: 1,
      explanation: "The blank needs a plural noun. The passage directly says recycled containers.",
      evidence: "used recycled containers to reduce costs",
      questionType: "sentence_completion"
    }
  },
  {
    id: "READ_Q_0003",
    contentType: "reading_question",
    skill: "reading",
    title: "MCQ: Transport Policy",
    topic: "cities",
    difficulty: "high",
    questionType: "multiple_choice_single",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "MCQ demo includes options and distractor explanation.",
    payload: {
      passageTitle: "Transport Policy",
      questionText: "What is the main reason the city expanded bus lanes?",
      options: ["A. To lower private car use", "B. To increase parking revenue", "C. To reduce train delays", "D. To attract tourists"],
      correctAnswer: "A",
      acceptableAnswers: ["A", "To lower private car use", "lower private car use"],
      explanation: "The passage links bus lanes with reducing dependence on private cars. The other options are distractors not supported by evidence.",
      evidence: "Officials said the new bus lanes were designed to reduce dependence on private cars.",
      questionType: "multiple_choice_single"
    }
  },
  {
    id: "LIST_Q_0001",
    contentType: "listening_question",
    skill: "listening",
    title: "Note completion: Museum Tour",
    topic: "culture",
    difficulty: "medium",
    questionType: "note_completion",
    publicationStatus: "approved",
    reviewStatus: "approved",
    reviewNote: "Transcript evidence exists; production publishing is blocked until a verified audio asset is attached.",
    payload: {
      questionText: "The tour begins in the ____ gallery.",
      correctAnswer: "ceramics",
      acceptableAnswers: ["ceramics", "ceramic"],
      explanation: "The guide says the group will begin in the ceramics gallery.",
      transcript: "We will begin in the ceramics gallery before moving upstairs.",
      timestamp: [12.4, 17.8],
      audioStatus: "needs_review",
      questionType: "note_completion"
    }
  },
  {
    id: "LIST_Q_0002",
    contentType: "listening_question",
    skill: "listening",
    title: "Number completion: Library Card",
    topic: "services",
    difficulty: "medium",
    questionType: "form_completion",
    publicationStatus: "approved",
    reviewStatus: "approved",
    reviewNote: "Answer structure exists; production publishing is blocked until verified audio is attached.",
    payload: {
      questionText: "The temporary card is valid for ____ days.",
      correctAnswer: "14",
      acceptableAnswers: ["14", "fourteen"],
      explanation: "The speaker corrects herself and confirms fourteen days, not forty days.",
      transcript: "The temporary card lasts for forty - sorry, fourteen days.",
      timestamp: [31.2, 35.9],
      audioStatus: "needs_review",
      questionType: "form_completion"
    }
  },
  {
    id: "LIST_Q_0003",
    contentType: "listening_question",
    skill: "listening",
    title: "Map labelling: Campus Cafe",
    topic: "education",
    difficulty: "high",
    questionType: "map_labelling",
    publicationStatus: "approved",
    reviewStatus: "approved",
    reviewNote: "Transcript evidence exists; production publishing is blocked until verified audio is attached.",
    payload: {
      questionText: "The cafe is located ____ the library.",
      correctAnswer: "opposite",
      acceptableAnswers: ["opposite", "opposite the library"],
      explanation: "The speaker says the cafe is opposite the library, not next to it.",
      transcript: "Do not go next to the library; the cafe is opposite it, across the courtyard.",
      timestamp: [48.0, 54.0],
      audioStatus: "needs_review",
      questionType: "map_labelling"
    }
  },
  {
    id: "WRITE_PROMPT_0001",
    contentType: "writing_prompt",
    skill: "writing",
    title: "Task 2: Public Transport",
    topic: "cities",
    difficulty: "high",
    questionType: "task_2",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Rubric metadata attached.",
    payload: {
      prompt: "Some people believe cities should invest more in public transport than roads. Discuss both views and give your opinion.",
      taskType: "task_2",
      rubric: ["Task Response", "Coherence and Cohesion", "Lexical Resource", "Grammatical Range and Accuracy"],
      samplePlan: ["Introduce both views", "Explain road investment benefits", "Explain public transport benefits", "Give opinion", "Conclude clearly"],
      explanation: "Students must discuss both views and give a clear opinion."
    }
  },
  {
    id: "WRITE_PROMPT_0002",
    contentType: "writing_prompt",
    skill: "writing",
    title: "Academic Task 1: Recycling Chart",
    topic: "environment",
    difficulty: "medium",
    questionType: "academic_task_1",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Task 1 demo has overview and key feature checklist.",
    payload: {
      prompt: "The chart shows recycling rates for paper, glass, and plastic in three countries between 2010 and 2020. Summarise the information by selecting and reporting the main features.",
      taskType: "academic_task_1",
      rubric: ["Task Achievement", "Coherence and Cohesion", "Lexical Resource", "Grammatical Range and Accuracy"],
      keyFeatures: ["overall trend", "highest material", "lowest material", "country comparison"],
      explanation: "A strong answer needs an overview, key comparisons, and no personal opinion."
    }
  },
  {
    id: "SPEAK_TOPIC_0001",
    contentType: "speaking_topic_set",
    skill: "speaking",
    title: "Speaking: A helpful person",
    topic: "people",
    difficulty: "medium",
    questionType: "part_1_2_3",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Parts 1, 2, and 3 included.",
    payload: {
      topic: "helpful people",
      part1: ["Who often helps you in daily life?", "Do you prefer helping friends or strangers?"],
      part2: "Describe a person who helped you. You should say who this person is, how they helped you, and why it was important.",
      part3: ["Why do people help strangers?", "Should schools teach children to help others?"],
      rubric: ["Fluency and Coherence", "Lexical Resource", "Grammatical Range and Accuracy", "Pronunciation"],
      sampleVocabulary: ["supportive", "reliable", "encouraging", "practical advice"]
    }
  },
  {
    id: "SPEAK_TOPIC_0002",
    contentType: "speaking_topic_set",
    skill: "speaking",
    title: "Speaking: A useful website",
    topic: "technology",
    difficulty: "high",
    questionType: "part_1_2_3",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Technology topic set ready for demo speaking flow.",
    payload: {
      topic: "technology and learning",
      part1: ["How often do you use websites for study?", "What kind of websites do you trust?"],
      part2: "Describe a useful website you often visit. You should say what it is, how you use it, and why it is useful.",
      part3: ["How has the internet changed education?", "What are the risks of learning online?"],
      rubric: ["Fluency and Coherence", "Lexical Resource", "Grammatical Range and Accuracy", "Pronunciation"],
      sampleVocabulary: ["reliable source", "interactive", "accessible", "self-paced learning"]
    }
  },
  {
    id: "VOCAB_0001",
    contentType: "vocab_entry",
    skill: "vocab",
    title: "sustainable",
    topic: "environment",
    difficulty: "medium",
    questionType: "academic_adjective",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Ready for SRS and games.",
    payload: { term: "sustainable", partOfSpeech: "adjective", englishDefinition: "able to continue without damaging resources or systems", vietnameseMeaning: "ben vung", exampleSentence: "Governments should encourage sustainable transport.", collocations: ["sustainable development", "sustainable transport"], synonyms: ["eco-friendly", "long-term"], antonyms: ["unsustainable"] }
  },
  {
    id: "VOCAB_0002",
    contentType: "vocab_entry",
    skill: "vocab",
    title: "mitigate",
    topic: "environment",
    difficulty: "high",
    questionType: "academic_verb",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Useful for Writing Task 2 problem-solution essays.",
    payload: { term: "mitigate", partOfSpeech: "verb", englishDefinition: "to make a problem less severe", vietnameseMeaning: "giam nhe", exampleSentence: "Governments can mitigate air pollution by improving public transport.", collocations: ["mitigate risk", "mitigate the impact"], synonyms: ["reduce", "alleviate"], antonyms: ["worsen"] }
  },
  {
    id: "VOCAB_0003",
    contentType: "vocab_entry",
    skill: "vocab",
    title: "fluctuate",
    topic: "data description",
    difficulty: "medium",
    questionType: "academic_verb",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Useful for Academic Writing Task 1.",
    payload: { term: "fluctuate", partOfSpeech: "verb", englishDefinition: "to rise and fall irregularly", vietnameseMeaning: "dao dong", exampleSentence: "Plastic recycling rates fluctuated during the ten-year period.", collocations: ["fluctuate slightly", "fluctuate considerably"], synonyms: ["vary"], antonyms: ["remain stable"] }
  },
  {
    id: "VOCAB_0004",
    contentType: "vocab_entry",
    skill: "vocab",
    title: "reliable",
    topic: "technology",
    difficulty: "medium",
    questionType: "academic_adjective",
    publicationStatus: "published",
    reviewStatus: "published",
    reviewNote: "Useful for Speaking and Writing about online sources.",
    payload: { term: "reliable", partOfSpeech: "adjective", englishDefinition: "able to be trusted or depended on", vietnameseMeaning: "dang tin cay", exampleSentence: "Students need reliable online sources when preparing for exams.", collocations: ["reliable source", "reliable information"], synonyms: ["trustworthy", "dependable"], antonyms: ["unreliable"] }
  },
  {
    id: "READ_Q_DRAFT_0002",
    contentType: "reading_question",
    skill: "reading",
    title: "Draft: Matching headings",
    topic: "science",
    difficulty: "high",
    questionType: "matching_headings",
    publicationStatus: "draft_for_human_review",
    reviewStatus: "draft_for_human_review",
    reviewNote: "Intentionally hidden from students until evidence spans are reviewed.",
    payload: { questionText: "Choose the best heading for paragraph B.", questionType: "matching_headings" }
  }
];

export const visibleStudentContent = sampleContent.filter(isStudentVisible);

export const sampleQuestionReviews = [
  { skill: "reading", questionId: "READ_Q_0001", questionText: "The first rooftop garden was profitable within one year.", studentAnswer: "FALSE", correctAnswer: "NOT GIVEN", quickExplanation: "The text does not mention profit, so the correct answer is NOT GIVEN rather than FALSE.", mistakeTags: ["false_vs_not_given_confusion", "not_given_over_inference"] },
  { skill: "reading", questionId: "READ_Q_0002", questionText: "Volunteers used recycled ____ to reduce costs.", studentAnswer: "recycled containers", correctAnswer: "containers", quickExplanation: "The answer must be one word. Extra words break the IELTS-style word limit rule.", mistakeTags: ["word_limit_error", "grammar_fit_error"] },
  { skill: "listening", questionId: "LIST_Q_0001", questionText: "The tour begins in the ____ gallery.", studentAnswer: "ceramic gallery", correctAnswer: "ceramics", quickExplanation: "The meaning is close, but the answer must fit the blank and word limit.", mistakeTags: ["word_limit_error", "form_completion_format_error"] },
  { skill: "writing", questionId: "WRITE_PROMPT_0001", questionText: "Public transport essay feedback", studentAnswer: "Short essay draft", correctAnswer: "Rubric-based score", quickExplanation: "Feedback order starts with grammar, then academic vocabulary, then content relevance.", mistakeTags: ["writing_weak_task_response", "grammar_article_preposition_errors"] },
  { skill: "speaking", questionId: "SPEAK_TOPIC_0001", questionText: "Describe a person who helped you.", studentAnswer: "Short spoken answer", correctAnswer: "Rubric-based score", quickExplanation: "Part 2 answer is too short for a confident long-turn estimate.", mistakeTags: ["speaking_low_fluency", "speaking_limited_vocabulary"] }
] as const;
