//#region src/model.ts
var e = [
	1 / 16,
	4 / 16,
	6 / 16,
	4 / 16,
	1 / 16
], t = 5e-4, n = 8192, r = .01, i = 2 ** -16, a = {
	amount: 0,
	size: 30,
	threshold: 80
};
function o(e, n) {
	return e * t * n;
}
function s(e) {
	let t = o(e, n);
	if (t <= 0) return 1;
	let r = Math.ceil(Math.log(3 * t * t + 1) / Math.log(4));
	return Math.min(10, Math.max(1, r));
}
function c(e) {
	return e.amount > 0;
}
//#endregion
//#region src/params.ts
var l = "glow", u = `${l}.glow`, d = [
	"amount",
	"size",
	"threshold"
], f = Object.fromEntries(d.map((e) => [e, `${u}.${e}`])), p = "draws", m = {
	amount: {
		min: 0,
		max: 100,
		step: 1
	},
	size: {
		min: 0,
		max: 100,
		step: 1
	},
	threshold: {
		min: 0,
		max: 100,
		step: 1
	}
};
function h() {
	return d.map((e) => f[e]);
}
function g(e, t, n) {
	return typeof e != "number" || !Number.isFinite(e) ? n : e < t.min ? t.min : e > t.max ? t.max : e;
}
function _(e) {
	return {
		amount: g(e("amount"), m.amount, a.amount),
		size: g(e("size"), m.size, a.size),
		threshold: g(e("threshold"), m.threshold, a.threshold)
	};
}
function v(e) {
	return _((t) => e[f[t]]);
}
function y(e) {
	let t = _((t) => e[t]);
	return c(t) ? s(t.size) : 0;
}
function b(e) {
	return {
		[f.amount]: e.amount,
		[f.size]: e.size,
		[f.threshold]: e.threshold
	};
}
function x() {
	return b(a);
}
//#endregion
//#region src/runtime.ts
var S = null;
function C(e) {
	S = e;
}
function w() {
	if (!S) throw Error("[glow] api() called before activate()");
	return S;
}
function T(e, t, ...n) {
	return w().react.createElement(e, t, ...n);
}
//#endregion
//#region src/Panel.ts
var E = [
	{
		label: "Amount",
		...m.amount,
		read: (e) => e.amount,
		write: (e, t) => ({
			...e,
			amount: t
		}),
		commitLabel: "amount",
		tip: "How much light spills from the bright areas"
	},
	{
		label: "Size",
		...m.size,
		read: (e) => e.size,
		write: (e, t) => ({
			...e,
			size: t
		}),
		commitLabel: "size",
		tip: "How far the glow reaches"
	},
	{
		label: "Threshold",
		...m.threshold,
		read: (e) => e.threshold,
		write: (e, t) => ({
			...e,
			threshold: t
		}),
		commitLabel: "threshold",
		tip: "Pixels brighter than this glow. At 0 the whole photo softens."
	}
], D = (e, t) => Number((Math.round(e / t) * t).toFixed(6));
function O() {
	let { Slider: e } = w().components, { Stack: t } = w().ui, n = w().develop.useParamScope(), r = v(n.getParams()), i = w().i18n.useT(), o = () => v(n.getParams()), s = (e) => n.setParams(b(e)), c = (e) => n.commit(`Glow ${e}`);
	return T(t, {
		gap: 2,
		style: n.maskId === null ? { padding: 12 } : void 0
	}, ...E.map((t) => T(e, {
		key: t.label,
		label: i(t.label),
		title: i(t.tip),
		value: D(t.read(r), t.step),
		min: t.min,
		max: t.max,
		step: t.step,
		defaultValue: t.read(a),
		onChange: (e) => s(t.write(o(), e)),
		onCommit: () => c(t.commitLabel)
	})));
}
//#endregion
//#region src/glsl.ts
function k(e) {
	let t = e.toPrecision(10);
	if (/e/i.test(t)) {
		let [e, n] = t.split(/e/i);
		return `${e.includes(".") ? e : `${e}.0`}e${Number(n)}`;
	}
	return t.includes(".") ? t : `${t}.0`;
}
var A = k, j = `
float glowB3(int d) { d = d < 0 ? -d : d; return d == 0 ? ${A(e[2])} : (d == 1 ? ${A(e[1])} : ${A(e[0])}); }
float glowLinear(float v) { return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4); }
vec3 glowLight(vec3 p) {
  float Y = luma(p);
  float T = glowLinear(threshold * 0.01);
  return p * (max(Y - T, 0.0) / max(Y, ${A(i)}));
}
vec3 glowLevel(vec2 uv) { vec3 p = readPrev(uv); return uPassIndex == 0 ? glowLight(p) : p; }
`, M = `
{
  float longEdge = max(1.0 / uTexel.x, 1.0 / uTexel.y);
  float sigma = size * ${A(t)} * longEdge;
  float passCount = float(uPassCount);
  float passIndex = float(uPassIndex);
  float s = sigma * inversesqrt((exp2(2.0 * passCount) - 1.0) / 3.0) * exp2(passIndex);
  vec3 sum = vec3(0.0);
  for (int dy = -2; dy <= 2; dy++) {
    for (int dx = -2; dx <= 2; dx++) {
      sum += glowB3(dx) * glowB3(dy) * glowLevel(vUv + vec2(float(dx), float(dy)) * s * uTexel);
    }
  }
  c = sum;
}
`, N = `
{
  if (amount > 0.0 && draws > 0.5) {
    lin += amount * ${A(r)} * max(stageResult, 0.0);
  }
}
`;
//#endregion
//#region src/stage.ts
function P() {
	return {
		key: "size",
		glslType: "float",
		default: a.size,
		range: { ...m.size },
		label: "Size"
	};
}
function F() {
	return {
		key: "threshold",
		glslType: "float",
		default: a.threshold,
		range: { ...m.threshold },
		label: "Threshold"
	};
}
function I() {
	return {
		glsl: M,
		helpers: j,
		iterations: {
			key: p,
			max: 10
		},
		uniforms: [P(), F()]
	};
}
function L() {
	return {
		id: u,
		name: "Glow",
		phase: "scene-linear",
		priority: 70,
		reads: "current",
		glsl: N,
		uniforms: [
			{
				key: "amount",
				glslType: "float",
				default: 0,
				range: { ...m.amount },
				label: "Amount"
			},
			P(),
			F(),
			{
				key: p,
				glslType: "float",
				default: 0,
				derived: !0
			}
		],
		passes: [I()],
		deriveUniforms: (e) => ({ [p]: y(e) }),
		presetScope: "global",
		mask: { maskable: !0 },
		dormantWhen: { amount: 0 }
	};
}
function R() {
	return [L()];
}
//#endregion
//#region src/index.ts
var z = `${l}.panel`;
function B() {
	let e = w().stores.useDevelopStore.getState();
	e.setDynParams(x()), e.commitEdit("Glow reset", { detail: "All settings" });
}
function V(e) {
	C(e);
	for (let t of R()) e.registerProcessingStage(t);
	e.registerPanel({
		id: z,
		title: "Glow",
		component: O,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 8,
			width: 268
		},
		modules: ["develop"],
		onReset: B,
		mask: {
			component: O,
			owns: h()
		}
	});
}
function H() {
	try {
		let e = w();
		for (let t of R()) e.unregisterProcessingStage(t.id);
	} catch {}
}
//#endregion
export { V as activate, H as deactivate };

//# sourceMappingURL=index.js.map