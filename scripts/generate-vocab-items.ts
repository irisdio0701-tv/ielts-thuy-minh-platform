import { generateVocabLearningItem } from "../src/modules/vocab/vocabGames";
const item = generateVocabLearningItem({ level: "B2", targetBand: 7, topic: "environment", skill: "writing", gameMode: "context_quest" });
console.log(JSON.stringify(item, null, 2));
