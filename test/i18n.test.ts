/// <reference types="vite/client" />
// Glow in the interface's language (Safelight 3.2.11, #326). Its text is keyed
// by the English: the panel reads it through api.i18n, and what it registers
// (the panel's title) Safelight translates under the same keys. Every locale
// file translates every key the extension shows.

import { describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { GlowPanel } from "../src/Panel";
import { initRuntime } from "../src/runtime";
import type { PanelContribution, ParamScope, SafelightAPI, SliderProps } from "../src/safelight";
import manifest from "../safelight.json";

const LOCALES: Record<string, Record<string, string>> = Object.fromEntries(
  Object.entries(import.meta.glob<Record<string, string>>("../locales/*.json", { eager: true, import: "default" })).map(([path, table]) => [
    path.replace(/^.*\/|\.json$/g, ""),
    table,
  ]),
);
const locale = (code: string): Record<string, string> => {
  const table = LOCALES[code];
  if (!table) throw new Error(`no locales/${code}.json`);
  return table;
};
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

interface Element {
  type: unknown;
  props: Record<string, unknown>;
  children: unknown[];
}

const Slider = () => null;
const Stack = () => null;

function sliderProps(node: unknown): SliderProps[] {
  if (!node || typeof node !== "object") return [];
  const el = node as Element;
  const own = el.type === Slider ? [el.props as unknown as SliderProps] : [];
  return [...own, ...el.children.flatMap(sliderProps)];
}

/** Glow over a plain-node React and an empty photo, in `messages`' language,
 *  recording every key it asks api.i18n for. */
function rig(messages: Record<string, string> = {}) {
  const asked = new Set<string>();
  const commits: string[] = [];
  const panels: PanelContribution[] = [];
  const t = (key: string): string => {
    asked.add(key);
    return messages[key] ?? key;
  };
  const scope: ParamScope = {
    maskId: null,
    getParam: () => undefined,
    getParams: () => ({}),
    setParams: () => undefined,
    commit: (label) => void commits.push(label),
  };
  const api = {
    react: { createElement: (type: unknown, props: Record<string, unknown> | null, ...children: unknown[]): Element => ({ type, props: props ?? {}, children }) },
    i18n: { t, useT: () => t },
    components: { Slider },
    ui: { Stack },
    develop: { useParamScope: () => scope },
    registerProcessingStage: () => undefined,
    unregisterProcessingStage: () => undefined,
    registerPanel: (c: PanelContribution) => void panels.push(c),
  } as unknown as SafelightAPI;
  return { api, asked, commits, panels };
}

describe("Glow in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    expect([...manifest.languages.available].sort()).toEqual(Object.keys(LOCALES).sort());
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const r = rig();
    activate(r.api);
    sliderProps(GlowPanel());
    deactivate();
    const keys = [...new Set([manifest.name, ...r.panels.map((p) => p.title), ...r.asked])].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels its sliders in the language in use, and keeps Undo's step names in English", () => {
    const de = locale("de");
    const r = rig(de);
    initRuntime(r.api);
    const sliders = sliderProps(GlowPanel());
    expect(sliders.map((s) => s.label)).toEqual([de.Amount, de.Size, de.Threshold]);
    expect(sliders[2].title).toBe(de["Pixels brighter than this glow. At 0 the whole photo softens."]);
    sliders[0].onCommit?.();
    expect(r.commits).toEqual(["Glow amount"]);
  });
});
