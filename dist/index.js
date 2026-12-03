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
	"threshold",
	"draws"
], f = Object.fromEntries(d.map((e) => [e, `${u}.${e}`])), p = {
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
function m() {
	return d.map((e) => f[e]);
}
function h(e, t, n, r) {
	let i = e[t];
	return typeof i != "number" || !Number.isFinite(i) ? r : i < n.min ? n.min : i > n.max ? n.max : i;
}
function g(e) {
	return {
		amount: h(e, f.amount, p.amount, a.amount),
		size: h(e, f.size, p.size, a.size),
		threshold: h(e, f.threshold, p.threshold, a.threshold)
	};
}
function _(e) {
	return {
		[f.amount]: e.amount,
		[f.size]: e.size,
		[f.threshold]: e.threshold,
		[f.draws]: c(e) ? s(e.size) : 0
	};
}
function v() {
	return _(a);
}
var y = [
	f.amount,
	f.size,
	f.threshold
];
function b(e) {
	if (!y.some((t) => t in e)) return null;
	let t = _(g(e)), n = e[f.draws];
	return (typeof n == "number" && Number.isFinite(n) ? n : 0) === t[f.draws] ? null : t;
}
//#endregion
//#region src/runtime.ts
var x = null;
function S(e) {
	x = e;
}
function C() {
	if (!x) throw Error("[glow] api() called before activate()");
	return x;
}
function w(e, t, ...n) {
	return C().react.createElement(e, t, ...n);
}
//#endregion
//#region src/Panel.ts
var T = [
	{
		label: "Amount",
		...p.amount,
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
		...p.size,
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
		...p.threshold,
		read: (e) => e.threshold,
		write: (e, t) => ({
			...e,
			threshold: t
		}),
		commitLabel: "threshold",
		tip: "Pixels brighter than this glow. At 0 the whole photo softens."
	}
], E = (e, t) => Number((Math.round(e / t) * t).toFixed(6));
function D() {
	let { Slider: e } = C().components, { Stack: t } = C().ui, n = C().develop.useParamScope(), r = g(n.getParams()), i = () => g(n.getParams()), o = (e) => n.setParams(_(e)), s = (e) => n.commit(`Glow ${e}`);
	return w(t, {
		gap: 2,
		style: n.maskId === null ? { padding: 12 } : void 0
	}, ...T.map((t) => w(e, {
		key: t.label,
		label: t.label,
		title: t.tip,
		value: E(t.read(r), t.step),
		min: t.min,
		max: t.max,
		step: t.step,
		defaultValue: t.read(a),
		onChange: (e) => o(t.write(i(), e)),
		onCommit: () => s(t.commitLabel)
	})));
}
//#endregion
//#region src/glsl.ts
function O(e) {
	let t = e.toPrecision(10);
	if (/e/i.test(t)) {
		let [e, n] = t.split(/e/i);
		return `${e.includes(".") ? e : `${e}.0`}e${Number(n)}`;
	}
	return t.includes(".") ? t : `${t}.0`;
}
var k = O, A = `
float glowB3(int d) { d = d < 0 ? -d : d; return d == 0 ? ${k(e[2])} : (d == 1 ? ${k(e[1])} : ${k(e[0])}); }
float glowLinear(float v) { return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4); }
vec3 glowLight(vec3 p) {
  float Y = luma(p);
  float T = glowLinear(threshold * 0.01);
  return p * (max(Y - T, 0.0) / max(Y, ${k(i)}));
}
vec3 glowLevel(vec2 uv) { vec3 p = readPrev(uv); return uPassIndex == 0 ? glowLight(p) : p; }
`, j = `
{
  float longEdge = max(1.0 / uTexel.x, 1.0 / uTexel.y);
  float sigma = size * ${k(t)} * longEdge;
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
`, M = `
{
  if (amount > 0.0 && draws > 0.5) {
    lin += amount * ${k(r)} * max(stageResult, 0.0);
  }
}
`;
//#endregion
//#region src/stage.ts
function N() {
	return {
		key: "size",
		glslType: "float",
		default: a.size,
		range: { ...p.size },
		label: "size"
	};
}
function P() {
	return {
		key: "threshold",
		glslType: "float",
		default: a.threshold,
		range: { ...p.threshold },
		label: "threshold"
	};
}
function F() {
	return {
		glsl: j,
		helpers: A,
		iterations: {
			key: "draws",
			max: 10
		},
		uniforms: [N(), P()]
	};
}
function I() {
	return {
		id: u,
		name: "Glow",
		phase: "scene-linear",
		priority: 70,
		reads: "current",
		glsl: M,
		uniforms: [
			{
				key: "amount",
				glslType: "float",
				default: 0,
				range: { ...p.amount },
				label: "amount"
			},
			N(),
			P(),
			{
				key: "draws",
				glslType: "float",
				default: 0,
				range: {
					min: 0,
					max: 10,
					step: 1
				}
			}
		],
		passes: [F()],
		presetScope: "global",
		mask: { maskable: !0 },
		dormantWhen: { amount: 0 }
	};
}
function L() {
	return [I()];
}
//#endregion
//#region src/index.ts
var R = `${l}.panel`, z = null;
function B() {
	let e = C().stores.useDevelopStore.getState();
	e.setDynParams(v()), e.commitEdit("Glow reset");
}
function V(e) {
	S(e);
	for (let t of L()) e.registerProcessingStage(t);
	e.registerPanel({
		id: R,
		title: "Glow",
		component: D,
		defaultDock: {
			module: "develop",
			direction: "right",
			order: 8,
			width: 268
		},
		modules: ["develop"],
		onReset: B,
		mask: {
			component: D,
			owns: m()
		}
	}), z = e.stores.useDevelopStore.subscribe((e, t) => {
		if (e.paramBag === t.paramBag) return;
		let n = b(e.paramBag);
		n && e.setDynParams(n);
	});
}
function H() {
	z?.(), z = null;
	try {
		let e = C();
		for (let t of L()) e.unregisterProcessingStage(t.id);
	} catch {}
}
//#endregion
export { V as activate, H as deactivate };

//# sourceMappingURL=index.js.map