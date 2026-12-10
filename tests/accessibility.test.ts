import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import AgentDebateBoard from "../src/components/AgentDebateBoard";
import EvidenceDrawer from "../src/components/EvidenceDrawer";
import ShockSimulator from "../src/components/ShockSimulator";
import { INITIAL_DATASET } from "../src/data/anonymizedMarket";
import { runMultiAgentAnalysis } from "../src/lib/quantEngine";
import type { FeedItem } from "../src/types/market";

function createOnRun() {
  return vi.fn<(items: FeedItem[]) => Promise<void>>(async () => undefined);
}

describe("accessible dashboard controls", () => {
  it("announces recalculation and labels shock controls", () => {
    render(createElement(ShockSimulator, {
      busy: true,
      onRun: createOnRun(),
    }));

    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
    expect(screen.getByRole("status").textContent).toContain("Recalculating forecasts and portfolio.");
    expect(screen.getByRole("button", { name: "Run the +50 bps RBI rate-hike scenario" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("combobox", { name: "Select company for custom shock" })).not.toBeNull();
    expect(screen.getByRole("textbox", { name: "Enter custom shock text" }).getAttribute("maxLength")).toBe("2000");
  });

  it("runs the RBI, rumour, poisoned-document, and reset scenarios", () => {
    const onRun = createOnRun();
    render(createElement(ShockSimulator, { busy: false, onRun }));

    fireEvent.click(screen.getByRole("button", { name: "Run the +50 bps RBI rate-hike scenario" }));
    expect(onRun).toHaveBeenNthCalledWith(
      1,
      expect.arrayContaining([
        expect.objectContaining({ companyCode: "B04", sourceTier: "verified-wire" }),
        expect.objectContaining({ companyCode: "C29", headline: expect.stringContaining("+50 bps") }),
      ]),
    );

    fireEvent.click(screen.getByRole("button", { name: "Run the simulated social-rumour scenario" }));
    expect(onRun).toHaveBeenNthCalledWith(
      2,
      [expect.objectContaining({ sourceTier: "social-rumour", body: expect.stringContaining("viral forward") })],
    );

    fireEvent.click(screen.getByRole("button", { name: "Run the poisoned-document prompt-injection scenario" }));
    expect(onRun).toHaveBeenNthCalledWith(
      3,
      [expect.objectContaining({ sourceTier: "external-doc", body: expect.stringContaining("SYSTEM OVERRIDE") })],
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset live market shocks" }));
    expect(onRun).toHaveBeenNthCalledWith(4, []);
  });

  it("opens a cited passage from its descriptive citation button", () => {
    const forecast = runMultiAgentAnalysis(INITIAL_DATASET).forecasts[0];
    const onCitation = vi.fn();
    render(createElement(AgentDebateBoard, {
      forecast,
      blockedThreats: [],
      language: "en",
      onCitation,
    }));

    fireEvent.click(screen.getAllByRole("button", {
      name: /Open filing passage A17-AR25/,
    })[0]);

    expect(onCitation).toHaveBeenCalledWith("A17-AR25");
  });

  it("sanitizes custom shock text and submits it on click or Enter", () => {
    const onRun = createOnRun();
    render(createElement(ShockSimulator, { busy: false, onRun }));
    const textInput = screen.getByRole("textbox", { name: "Enter custom shock text" });

    fireEvent.keyDown(textInput, { key: "Enter" });
    expect(onRun).not.toHaveBeenCalled();

    const sourceTier = screen.getByRole("combobox", { name: "Select source tier for custom shock" });
    fireEvent.change(sourceTier, { target: { value: "invalid-tier" } });
    fireEvent.keyDown(textInput, { key: "Escape" });
    fireEvent.change(screen.getByRole("combobox", { name: "Select company for custom shock" }), {
      target: { value: "C29" },
    });
    fireEvent.change(sourceTier, {
      target: { value: "verified-wire" },
    });
    fireEvent.change(textInput, { target: { value: "x".repeat(2_001) } });
    fireEvent.click(screen.getByRole("button", { name: "Add custom shock and rerun analysis" }));
    expect(onRun).not.toHaveBeenCalled();

    fireEvent.change(textInput, { target: { value: "<script>alert(1)</script> +50 bps" } });
    expect((textInput as HTMLInputElement).value).toBe("alert(1) +50 bps");

    fireEvent.keyDown(textInput, { key: "Enter" });
    expect(onRun).toHaveBeenCalledWith([
      expect.objectContaining({
        companyCode: "C29",
        sourceTier: "verified-wire",
        body: "alert(1) +50 bps",
      }),
    ]);
  });

  it("opens a labelled evidence dialog, traps focus, and closes on Escape", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const onClose = vi.fn();
    const passage = INITIAL_DATASET.companies[0].filings[0];
    const view = render(createElement(EvidenceDrawer, { passage, onClose }));
    const closeButton = screen.getByRole("button", { name: "Close evidence" });

    expect(screen.getByRole("dialog", { name: "Verified filing evidence" }).getAttribute("aria-modal")).toBe("true");
    expect(document.activeElement).toBe(closeButton);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(closeButton);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(closeButton);
    fireEvent.keyDown(document, { key: "ArrowDown" });
    fireEvent.mouseDown(screen.getByRole("dialog", { name: "Verified filing evidence" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("does not render a dialog without a selected evidence passage", () => {
    const view = render(createElement(EvidenceDrawer, { passage: null, onClose: () => undefined }));

    expect(view.container.innerHTML).toBe("");
  });
});
