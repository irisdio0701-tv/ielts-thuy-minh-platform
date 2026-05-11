import type { IELTSQuestion, QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";

export type QuestionPublishManifest = {
  generatedAt: string;
  approvalMode: "ai_gpt_sample_plus_rule_gate" | "rule_gate_only";
  approvedBy: string;
  audioDeleted: 0;
  concrete: {
    audited: number;
    published: number;
    blocked: number;
    publishedIds: string[];
    blockedIds: string[];
  };
  virtualUniverse: {
    total: number;
    published: number;
    blocked: number;
    bySkill: Record<QuestionSkill, { total: number; published: number; blocked: number }>;
  };
  gates: string[];
  warning: string;
};

function getManifestPath() {
  const path = require("path") as typeof import("path");
  return path.join(process.cwd(), "data", "question-bank", "question-publish-manifest.json");
}

function getListeningAudioQaVerifiedIds(): Set<string> {
  if (typeof window !== "undefined") return new Set();
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const verificationPath = path.join(process.cwd(), "data", "question-bank", "listening-audio-verification.json");
    if (!fs.existsSync(verificationPath)) return new Set();
    const report = JSON.parse(fs.readFileSync(verificationPath, "utf8")) as {
      items?: Record<string, { status?: string }>;
    };
    return new Set(
      Object.entries(report.items || {})
        .filter(([, item]) => item.status === "AUTOMATED_QA_VERIFIED")
        .map(([questionId]) => questionId),
    );
  } catch {
    return new Set();
  }
}

function getListeningAudioQaVerifiedCount() {
  if (typeof window !== "undefined") return 0;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const verificationPath = path.join(process.cwd(), "data", "question-bank", "listening-audio-verification.json");
    if (!fs.existsSync(verificationPath)) return 0;
    const report = JSON.parse(fs.readFileSync(verificationPath, "utf8")) as {
      summary?: { automatedQaVerified?: number };
    };
    return report.summary?.automatedQaVerified || 0;
  } catch {
    return 0;
  }
}

export function readQuestionPublishManifest(): QuestionPublishManifest | null {
  if (typeof window !== "undefined") return null;
  try {
    const fs = require("fs") as typeof import("fs");
    const manifestPath = getManifestPath();
    if (!fs.existsSync(manifestPath)) return null;
    return JSON.parse(fs.readFileSync(manifestPath, "utf8")) as QuestionPublishManifest;
  } catch {
    return null;
  }
}

export function isQuestionPublishedByAiGate(question: Pick<IELTSQuestion, "id" | "skill">) {
  const manifest = readQuestionPublishManifest();
  if (!manifest) return false;
  if (manifest.concrete.blockedIds.includes(question.id)) return false;
  if (question.skill === "listening") {
    return manifest.concrete.publishedIds.includes(question.id) && getListeningAudioQaVerifiedIds().has(question.id);
  }
  return manifest.concrete.publishedIds.includes(question.id);
}

export function getQuestionPublishApproval(question: Pick<IELTSQuestion, "id" | "skill">) {
  const manifest = readQuestionPublishManifest();
  const published = isQuestionPublishedByAiGate(question);
  return {
    published,
    approvedBy: published ? manifest?.approvedBy || "AI_GPT_AND_RULE_SUITABILITY_GATE" : null,
    approvedAt: published ? manifest?.generatedAt || null : null,
    approvalMode: published ? manifest?.approvalMode || "rule_gate_only" : null,
  };
}

export function getQuestionPublishSummary() {
  const strict = getStrictIeltsAuditPublishSummary();
  return strict;
}

function getStrictIeltsAuditPublishSummary() {
  const bySkill: Record<QuestionSkill, { total: number; published: number; blocked: number }> = {
    reading: { total: 0, published: 0, blocked: 0 },
    listening: { total: 0, published: 0, blocked: 0 },
    writing: { total: 0, published: 0, blocked: 0 },
    speaking: { total: 0, published: 0, blocked: 0 },
  };

  if (typeof window === "undefined") {
    try {
      const fs = require("fs") as typeof import("fs");
      const path = require("path") as typeof import("path");
      const auditPath = path.join(process.cwd(), "reports", "ielts-content-audit.json");
      if (fs.existsSync(auditPath)) {
        const report = JSON.parse(fs.readFileSync(auditPath, "utf8")) as {
          generatedAt?: string;
          entries?: Array<{ skill?: QuestionSkill; classification?: string }>;
        };
        for (const entry of report.entries ?? []) {
          if (!entry.skill || !(entry.skill in bySkill)) continue;
          bySkill[entry.skill].total += 1;
          if (entry.classification === "KEEP") bySkill[entry.skill].published += 1;
        }
        for (const skill of Object.keys(bySkill) as QuestionSkill[]) {
          bySkill[skill].blocked = Math.max(0, bySkill[skill].total - bySkill[skill].published);
        }
        const published = Object.values(bySkill).reduce((sum, item) => sum + item.published, 0);
        const blocked = Object.values(bySkill).reduce((sum, item) => sum + item.blocked, 0);
        return {
          generatedAt: report.generatedAt ?? null,
          approvalMode: "strict_ielts_audit_gate",
          published,
          blocked,
          audioDeleted: 0,
          bySkill,
          warning:
            "Strict IELTS-only publish gate is active. Only KEEP items from reports/ielts-content-audit.json count as published; virtual generated-bank publishing is disabled.",
        };
      }
    } catch {
      // Fall through to zero-safe summary.
    }
  }

  return {
    generatedAt: null,
    approvalMode: "strict_ielts_audit_gate",
    published: 0,
    blocked: 0,
    audioDeleted: 0,
    bySkill,
    warning: "Strict IELTS audit report is missing. Run npm.cmd run content:audit:ielts before publishing.",
  };
}
