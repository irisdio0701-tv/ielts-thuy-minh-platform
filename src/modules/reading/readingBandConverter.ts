import { academicReadingBandTable, generalReadingBandTable, lookupBand } from "@/config/bandTables";
import type { IELTSModule } from "./types";
export function convertReadingRawScoreToBand(rawScore: number, module: IELTSModule = "Academic"): number { return lookupBand(rawScore, module === "Academic" ? academicReadingBandTable : generalReadingBandTable); }
