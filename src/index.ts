// Glow — Safelight extension (MIT).
//
// Highlights bloom into their surroundings in linear light: the pixels above
// a luminance threshold, in their own colour, blurred to a size and added
// back at an amount. Registers one scene-linear GPU stage (stage.ts) and the
// Develop panel (Panel.ts).

import { GlowPanel } from "./Panel";
import { EXT_ID, allKeys, resetPatch } from "./params";
import { api, initRuntime } from "./runtime";
import type { SafelightAPI } from "./safelight";
import { allStages } from "./stage";

const PANEL_ID = `${EXT_ID}.panel`;

function reset(): void {
  const dev = api().stores.useDevelopStore.getState();
  dev.setDynParams(resetPatch());
  void dev.commitEdit("Glow reset", { detail: "All settings" });
}

export function activate(host: SafelightAPI): void {
  initRuntime(host);

  // An untouched photo's bag has no keys and a reset one takes no draws, so
  // neither runs the prepass, and the inline's gate keeps it bit-exact.
  for (const stage of allStages()) host.registerProcessingStage(stage);

  host.registerPanel({
    id: PANEL_ID,
    title: "Glow",
    component: GlowPanel,
    defaultDock: { module: "develop", direction: "right", order: 8, width: 268 },
    modules: ["develop"],
    onReset: reset,
    // The same panel edits a mask's glow in the Masking panel's Adjust tab.
    mask: { component: GlowPanel, owns: allKeys() },
  });
}

export function deactivate(): void {
  // The host sweeps this extension's registrations on disable or uninstall;
  // dropping the stage explicitly keeps a re-enable clean.
  try {
    const host = api();
    for (const stage of allStages()) host.unregisterProcessingStage(stage.id);
  } catch {
    /* activate() never ran — nothing to tear down */
  }
}
