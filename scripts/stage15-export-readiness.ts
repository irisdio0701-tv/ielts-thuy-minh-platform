import { mlopsDatasets } from "../src/modules/stages12to20/opsData";
const exports = mlopsDatasets.map((dataset) => ({ datasetId: dataset.datasetId, version: dataset.version, anonymised: dataset.anonymised, exportPath: dataset.exportPath, excludedFields: ["name", "email", "phone", "address", "direct_student_id", "private_notes"] }));
console.log(JSON.stringify({ ok: true, exports }, null, 2));
