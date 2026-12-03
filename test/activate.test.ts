// Activation contract against a stand-in API: what activate() registers under
// the extension id, that nothing rewrites a loaded bag, and that deactivate()
// tears everything down. No React
// render — the component is exercised in the app.

import { afterEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { DEFAULT_PARAMS } from "../src/model";
import { GlowPanel } from "../src/Panel";
import { STAGE_ID, bagPatch } from "../src/params";
import type { PanelContribution, ProcessingStageContribution, SafelightAPI } from "../src/safelight";
import { type DevelopSlice, fakeStore } from "./support/fake-store";

interface Registered {
  stages: ProcessingStageContribution[];
  panels: PanelContribution[];
  unregisteredStages: string[];
  patches: Record<string, unknown>[];
  commits: string[];
}

function fakeApi() {
  const registered: Registered = { stages: [], panels: [], unregisteredStages: [], patches: [], commits: [] };
  const develop = fakeStore<DevelopSlice>({
    photoId: null,
    paramBag: {},
    setDynParams: (patch) => {
      registered.patches.push(patch);
      develop.setState((s) => ({ paramBag: { ...s.paramBag, ...patch } }));
    },
    commitEdit: async (label) => void registered.commits.push(label),
  });
  const api = {
    version: 1,
    extensionId: "glow",
    registerProcessingStage: (c: ProcessingStageContribution) => void registered.stages.push(c),
    unregisterProcessingStage: (id: string) => void registered.unregisteredStages.push(id),
    registerPanel: (c: PanelContribution) => void registered.panels.push(c),
    stores: { useDevelopStore: develop },
  } as unknown as SafelightAPI;
  return { api, registered, develop };
}

const EDITED = { amount: 40, size: 55, threshold: 60 };

describe("activate", () => {
  afterEach(() => deactivate());

  it("registers the stage and the panel", () => {
    const { api, registered } = fakeApi();
    activate(api);
    expect(registered.stages.map((s) => s.id)).toEqual([STAGE_ID]);
    expect(registered.panels.map((p) => p.id)).toEqual(["glow.panel"]);
    expect(registered.panels[0].title).toBe("Glow");
    expect(registered.panels[0].component).toBe(GlowPanel);
    expect(registered.panels[0].defaultDock).toEqual({ module: "develop", direction: "right", order: 8, width: 268 });
    expect(typeof registered.panels[0].onReset).toBe("function");
  });

  it("offers the panel in masks, owning every key it writes", () => {
    const { api, registered } = fakeApi();
    activate(api);
    expect(registered.panels[0].mask?.component).toBe(GlowPanel);
    expect([...(registered.panels[0].mask?.owns ?? [])].sort()).toEqual(Object.keys(bagPatch(DEFAULT_PARAMS)).sort());
  });

  it("resets the photo's glow to the defaults from the dock header, in one commit", () => {
    const { api, registered, develop } = fakeApi();
    activate(api);
    develop.setState({ paramBag: bagPatch(EDITED) });
    registered.panels[0].onReset?.();
    expect(develop.getState().paramBag).toEqual(bagPatch(DEFAULT_PARAMS));
    expect(registered.commits).toEqual(["Glow reset"]);
  });

  it("leaves a loaded bag as it is, a draw count stored by an older release included", () => {
    const { api, registered, develop } = fakeApi();
    activate(api);
    develop.setState({ paramBag: { ...bagPatch(EDITED), [`${STAGE_ID}.draws`]: 0 } });
    develop.setState({ paramBag: bagPatch(EDITED) });
    expect(registered.patches).toEqual([]);
  });

  it("drops the stage on deactivate", () => {
    const { api, registered } = fakeApi();
    activate(api);
    deactivate();
    expect(registered.unregisteredStages).toEqual([STAGE_ID]);
  });
});
