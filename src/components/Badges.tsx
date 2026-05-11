import type { ContentStatus, Skill } from "@/modules/shared/types";
export function StatusBadge({ status }: { status: ContentStatus | string }) { const cls = status === "published" ? "published" : status === "needs_revision" || status === "archived" ? "red" : "draft"; return <span className={"badge " + cls}>{status}</span>; }
export function SkillBadge({ skill }: { skill: Skill | string }) { return <span className="badge green">{skill}</span>; }
export function ScoreBandBadge({ label, score }: { label?: string; score: number | string }) { return <span className="badge amber">{label ?? "Estimated IELTS-style Band"}: {score}</span>; }
