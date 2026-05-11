import { sampleContent } from "../src/modules/shared/sampleData";
console.log("Development seed preview. Use this only for local/staging seed verification before connecting Prisma writes.");
console.log(JSON.stringify(sampleContent.map((item) => ({ id: item.id, skill: item.skill, status: item.publicationStatus })), null, 2));
