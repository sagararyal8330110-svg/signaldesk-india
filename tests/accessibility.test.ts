import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const shockSimulator = readFileSync(
  new URL("../src/components/ShockSimulator.tsx", import.meta.url),
  "utf8",
);
const evidenceDrawer = readFileSync(
  new URL("../src/components/EvidenceDrawer.tsx", import.meta.url),
  "utf8",
);
const agentDebateBoard = readFileSync(
  new URL("../src/components/AgentDebateBoard.tsx", import.meta.url),
  "utf8",
);

describe("accessible component source", () => {
  it("announces status updates and labels shock controls", () => {
    expect(shockSimulator).toContain('aria-live="polite"');
    expect(shockSimulator).toContain('role="status"');
    expect(shockSimulator).toContain('aria-label="Select company for custom shock"');
    expect(shockSimulator).toContain('aria-label="Enter custom shock text"');
  });

  it("labels the evidence modal and exposes it as a dialog", () => {
    expect(evidenceDrawer).toContain('aria-modal="true"');
    expect(evidenceDrawer).toContain('role="dialog"');
    expect(evidenceDrawer).toContain('aria-label="Verified filing evidence"');
  });

  it("marks localized explanations with their selected language, including Hindi", () => {
    expect(agentDebateBoard).toContain('language: "en" | "hi"');
    expect(agentDebateBoard).toContain("lang={language}");
  });

  it("uses WCAG AA text and background utility class pairs", () => {
    expect(agentDebateBoard).toContain("bg-emerald-50 text-emerald-800");
    expect(agentDebateBoard).toContain("bg-rose-50 text-rose-800");
    expect(agentDebateBoard).toContain("bg-amber-50 text-amber-800");
  });
});
