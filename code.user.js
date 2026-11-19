// ==UserScript==
// @name         UBW / Unit4 ERP Dark Mode
// @namespace    https://github.com/fopdk
// @version      1.0.2
// @author       FREDERICK
// @description  Dark mode for Unit4 Business World (UBW). Rewrites the page's own stylesheet colors at runtime, so ExtJS grids, timesheets, menus and dialogs all follow.
// @match        https://ubw.unit4cloud.com/se_kno_prod_web/*
// @icon         https://ubw.unit4cloud.com/se_kno_prod_web/System/Images/Renderer/U4Agr.ico
// @run-at       document-start
// @sandbox      JavaScript
// @grant        GM_registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      services-cdn.unit4rd.com
// @connect      *
// @downloadURL  https://github.com/fopdk/ubw-darkmode/raw/main/code.user.js
// @updateURL    https://github.com/fopdk/ubw-darkmode/raw/main/code.user.js
// ==/UserScript==

(function () {
  'use strict';

  const PW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const MARK = 'data-ubw-dark';

  // ---------------------------------------------------------------- toggle
  const getEnabled = () => {
    try { return typeof GM_getValue === 'function' ? GM_getValue('enabled', true) : true; } catch (e) { return true; }
  };
  const setEnabled = (v) => {
    try { if (typeof GM_setValue === 'function') GM_setValue('enabled', v); } catch (e) { /* ignore */ }
  };
  const toggle = () => { setEnabled(!getEnabled()); location.reload(); };

  try {
    if (typeof GM_registerMenuCommand === 'function') {
      GM_registerMenuCommand((getEnabled() ? 'Disable' : 'Enable') + ' dark mode (Alt+Shift+D)', toggle);
    }
  } catch (e) { /* ignore */ }

  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) { e.preventDefault(); toggle(); }
  }, true);

  if (!getEnabled()) return;

  // ------------------------------------------------------------ color math
  const NAMED = {
    white: [255, 255, 255], black: [0, 0, 0], silver: [192, 192, 192], gray: [128, 128, 128],
    grey: [128, 128, 128], whitesmoke: [245, 245, 245], gainsboro: [220, 220, 220],
    lightgray: [211, 211, 211], lightgrey: [211, 211, 211], darkgray: [169, 169, 169],
    darkgrey: [169, 169, 169], dimgray: [105, 105, 105], dimgrey: [105, 105, 105],
    snow: [255, 250, 250], ivory: [255, 255, 240], linen: [250, 240, 230],
    aliceblue: [240, 248, 255], ghostwhite: [248, 248, 255], azure: [240, 255, 255],
    lightyellow: [255, 255, 224], lightblue: [173, 216, 230], beige: [245, 245, 220],
    red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255], navy: [0, 0, 128],
    maroon: [128, 0, 0], darkblue: [0, 0, 139], darkred: [139, 0, 0], yellow: [255, 255, 0],
    orange: [255, 165, 0], purple: [128, 0, 128], teal: [0, 128, 128],
  };
  const COLOR_RE = new RegExp(
    '#[0-9a-fA-F]{3,8}\\b|rgba?\\([^)]*\\)|hsla?\\([^)]*\\)|\\b(?:' + Object.keys(NAMED).join('|') + ')\\b',
    'gi'
  );

  function parseColor(str) {
    const s = str.trim().toLowerCase();
    if (s[0] === '#') {
      let h = s.slice(1);
      if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
      if (h.length !== 6 && h.length !== 8) return null;
      const n = (i) => parseInt(h.slice(i, i + 2), 16);
      return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
    }
    if (s.startsWith('rgb')) {
      const p = s.slice(s.indexOf('(') + 1, -1).split(/[\s,\/]+/).filter(Boolean);
      if (p.length < 3) return null;
      const ch = (v) => (v.endsWith('%') ? parseFloat(v) * 2.55 : parseFloat(v));
      let a = p[3] === undefined ? 1 : (p[3].endsWith('%') ? parseFloat(p[3]) / 100 : parseFloat(p[3]));
      return [ch(p[0]), ch(p[1]), ch(p[2]), a];
    }
    if (s.startsWith('hsl')) {
      const p = s.slice(s.indexOf('(') + 1, -1).split(/[\s,\/]+/).filter(Boolean);
      if (p.length < 3) return null;
      const [r, g, b] = hslToRgb(parseFloat(p[0]) / 360, parseFloat(p[1]) / 100, parseFloat(p[2]) / 100);
      const a = p[3] === undefined ? 1 : (p[3].endsWith('%') ? parseFloat(p[3]) / 100 : parseFloat(p[3]));
      return [r, g, b, a];
    }
    if (NAMED[s]) return [...NAMED[s], 1];
    return null;
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    if (s === 0) { const v = l * 255; return [v, v, v]; }
    const hue = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
  }

  // Lightness remapping per role. Hue is preserved so UBW's blue selection,
  // yellow/red status cells etc. keep their meaning as dark tints.
  const MAP = {
    // light surfaces -> dark surfaces (white -> ~#1a1a1a). Dark accents (#00436a, #0d78aa) stay.
    bg: (h, s, l) => (l > 0.5 ? [h, s * 0.8, 0.10 + (1 - l) * 0.75] : [h, s, l]),
    // dark text -> light text (#424747 -> ~#c8cdcd). Light text (white on blue buttons) stays.
    text: (h, s, l) => (l < 0.6 ? [h, Math.min(s, 0.85), 0.93 - l * 0.5] : [h, s, l]),
    // light borders -> subtle dark borders; pure-black borders -> grey so they stay visible
    border: (h, s, l) => (l > 0.4 ? [h, s * 0.8, 0.15 + (1 - l) * 0.55] : [h, s, l < 0.25 ? 0.3 : l]),
    // light glows -> dark; dark drop shadows stay
    shadow: (h, s, l) => (l > 0.5 ? [h, s, 0.08] : [h, s, l]),
    // SVG fill/stroke: shapes are used both as backgrounds (UBW's today/weekend
    // column markers) and as icons, so light fills darken and dark fills lighten.
    fill: (h, s, l) => (l > 0.5 ? MAP.bg(h, s, l) : MAP.text(h, s, l)),
  };

  const cache = new Map();
  function mapColor(token, kind) {
    const key = kind + '|' + token;
    if (cache.has(key)) return cache.get(key);
    let out = token;
    const c = parseColor(token);
    if (c && c[3] > 0) {
      const [h, s, l] = rgbToHsl(c[0], c[1], c[2]);
      const [nh, ns, nl] = MAP[kind](h, s, l);
      const [r, g, b] = hslToRgb(nh, ns, nl).map((v) => Math.round(Math.max(0, Math.min(255, v))));
      out = c[3] >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+c[3].toFixed(3)})`;
    }
    cache.set(key, out);
    return out;
  }

  // UBW draws most toolbar/nav icons as inline SVG data URIs with hardcoded
  // dark fills (e.g. fill="#424747"). Lighten those; leave light fills alone.
  const SVG_ATTR_RE = /((?:fill|stroke|stop-color|color)\s*[=:]\s*["']?)(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|black|gray|grey|dimgray|dimgrey)/gi;
  const svgCache = new Map();
  function transformSvgUrl(u) {
    if (svgCache.has(u)) return svgCache.get(u);
    let out = u;
    try {
      const m = /^url\(\s*(['"]?)data:image\/svg\+xml([^,]*),([\s\S]*?)\1\s*\)$/i.exec(u);
      if (m) {
        const [, q, meta, payload] = m;
        const b64 = /;base64/i.test(meta);
        const svg = b64 ? atob(payload) : decodeURIComponent(payload);
        const nsvg = svg.replace(SVG_ATTR_RE, (_, pre, col) => pre + mapColor(col, 'text'));
        if (nsvg !== svg) {
          const enc = b64 ? btoa(nsvg) : encodeURIComponent(nsvg).replace(/'/g, '%27');
          out = `url(${q || '"'}data:image/svg+xml${meta},${enc}${q || '"'})`;
        }
      }
    } catch (e) { /* leave untouched */ }
    svgCache.set(u, out);
    return out;
  }

  function transformValue(val, kind) {
    if (!val) return val;
    const urls = [];
    const masked = val.replace(/url\((?:[^()]|\([^)]*\))*\)/gi, (m) => {
      urls.push(kind === 'bg' && /data:image\/svg\+xml/i.test(m) ? transformSvgUrl(m) : m);
      return `\u0000${urls.length - 1}\u0000`;
    });
    const out = masked.replace(COLOR_RE, (m) => mapColor(m, kind));
    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => urls[+i]);
  }

  function propKind(name) {
    switch (name) {
      case 'fill': case 'stroke':
        return 'fill';
      case 'color': case 'caret-color':
      case 'text-decoration-color': case '-webkit-text-fill-color': case '-webkit-text-stroke-color':
        return 'text';
      case 'background-color': case 'background-image':
        return 'bg';
      case 'outline-color': case 'column-rule-color':
        return 'border';
      case 'box-shadow': case 'text-shadow':
        return 'shadow';
      default:
        return /^border-.*color$/.test(name) ? 'border' : null;
    }
  }

  // Collect [prop, newValue, priority] for a declaration block.
  function diffDecl(style) {
    const changes = [];
    for (let i = 0; i < style.length; i++) {
      const name = style[i];
      const kind = propKind(name);
      if (!kind) continue;
      const v = style.getPropertyValue(name);
      const nv = transformValue(v, kind);
      if (nv !== v) changes.push([name, nv, style.getPropertyPriority(name)]);
    }
    return changes;
  }

  // ----------------------------------------------------- stylesheet rewrite
  const doneSheets = new WeakSet();
  const doneCrossOrigin = new Set();

  function walkRules(rules) {
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (r.styleSheet) { processSheet(r.styleSheet); continue; } // @import
      if (r.style) {
        const ch = diffDecl(r.style);
        for (const [n, v, p] of ch) r.style.setProperty(n, v, p);
      }
      if (r.cssRules) walkRules(r.cssRules); // @media, @supports, nesting
    }
  }

  function processSheet(sheet) {
    if (!sheet || doneSheets.has(sheet)) return;
    const owner = sheet.ownerNode;
    if (owner && owner.hasAttribute && owner.hasAttribute(MARK)) { doneSheets.add(sheet); return; }
    let rules;
    try { rules = sheet.cssRules; } catch (e) { rules = null; }
    if (!rules) {
      // Cross-origin (CDN) sheet: unreadable via CSSOM, so fetch and add a color-only override.
      if (sheet.href && owner) { doneSheets.add(sheet); fetchOverride(sheet.href, owner); }
      return;
    }
    doneSheets.add(sheet);
    try { walkRules(rules); } catch (e) { /* skip a sheet that fails mid-way */ }
  }

  function serializeOverride(rules) {
    let out = '';
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (r.style && r.selectorText) {
        const ch = diffDecl(r.style);
        if (ch.length) out += `${r.selectorText}{${ch.map(([n, v, p]) => `${n}:${v}${p ? ' !important' : ''}`).join(';')}}\n`;
      } else if (r.cssRules && r.conditionText !== undefined) {
        const inner = serializeOverride(r.cssRules);
        const at = r.constructor && /Supports/.test(r.constructor.name) ? '@supports' : '@media';
        if (inner) out += `${at} ${r.conditionText}{\n${inner}}\n`;
      }
    }
    return out;
  }

  function fetchOverride(href, owner) {
    if (doneCrossOrigin.has(href) || typeof GM_xmlhttpRequest !== 'function') return;
    doneCrossOrigin.add(href);
    GM_xmlhttpRequest({
      method: 'GET',
      url: href,
      onload: (res) => {
        if (res.status < 200 || res.status >= 300) return;
        try {
          const tmp = new CSSStyleSheet();
          tmp.replaceSync(res.responseText.replace(/@import[^;]+;/g, ''));
          const css = serializeOverride(tmp.cssRules);
          if (!css) return;
          const st = document.createElement('style');
          st.setAttribute(MARK, 'override');
          st.textContent = css;
          owner.after(st);
        } catch (e) { /* ignore unparsable sheet */ }
      },
    });
  }

  // --------------------------------------------------------- inline styles
  const written = new WeakMap(); // element -> Map(prop -> value we wrote)

  function processInline(el) {
    const st = el.style;
    if (!st || !st.length) return;
    let mine = written.get(el);
    const changes = [];
    for (let i = 0; i < st.length; i++) {
      const name = st[i];
      const kind = propKind(name);
      if (!kind) continue;
      const v = st.getPropertyValue(name);
      if (mine && mine.get(name) === v) continue; // already ours, avoid double-flipping
      const nv = transformValue(v, kind);
      if (nv !== v) changes.push([name, nv, st.getPropertyPriority(name)]);
    }
    if (!changes.length) return;
    if (!mine) { mine = new Map(); written.set(el, mine); }
    for (const [n, v, p] of changes) {
      st.setProperty(n, v, p);
      mine.set(n, st.getPropertyValue(n));
    }
  }

  function processTree(node) {
    if (node.nodeType !== 1 && node.nodeType !== 11) return;
    if (node.nodeType === 1 && node.hasAttribute('style')) processInline(node);
    if (node.querySelectorAll) node.querySelectorAll('[style]').forEach(processInline);
  }

  // --------------------------------------------------------- shadow DOM
  const roots = new Set();
  try {
    const proto = PW.Element.prototype;
    const orig = proto.attachShadow;
    if (orig && !orig.__ubwDark) {
      const patched = function (init) {
        const root = orig.call(this, init);
        try { registerRoot(root); } catch (e) { /* ignore */ }
        return root;
      };
      patched.__ubwDark = true;
      proto.attachShadow = patched;
    }
  } catch (e) { /* ignore */ }

  function registerRoot(root) {
    if (roots.has(root)) return;
    roots.add(root);
    observer.observe(root, OBS_OPTS);
    scheduleScan();
  }

  // ------------------------------------------------------------- scanning
  let scanQueued = false;
  const pendingInline = new Set();
  const pendingTrees = new Set();

  function scanSheets() {
    for (const s of document.styleSheets) processSheet(s);
    if (document.adoptedStyleSheets) for (const s of document.adoptedStyleSheets) processSheet(s);
    for (const r of roots) {
      for (const s of r.styleSheets) processSheet(s);
      if (r.adoptedStyleSheets) for (const s of r.adoptedStyleSheets) processSheet(s);
    }
  }

  function flush() {
    scanQueued = false;
    scanSheets();
    for (const n of pendingTrees) processTree(n);
    pendingTrees.clear();
    for (const el of pendingInline) processInline(el);
    pendingInline.clear();
  }

  function scheduleScan() {
    if (scanQueued) return;
    scanQueued = true;
    (window.requestAnimationFrame || setTimeout)(flush);
  }

  const OBS_OPTS = { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] };
  const observer = new MutationObserver((muts) => {
    let dirty = false;
    for (const m of muts) {
      if (m.type === 'attributes') { pendingInline.add(m.target); dirty = true; continue; }
      for (const n of m.addedNodes) {
        if (n.nodeType === 1) { pendingTrees.add(n); dirty = true; }
      }
      if (m.target && (m.target.nodeName === 'STYLE')) dirty = true; // style text replaced
    }
    if (dirty) scheduleScan();
  });

  // Link stylesheets finish loading after insertion; load doesn't bubble, so capture it.
  document.addEventListener('load', (e) => {
    const t = e.target;
    if (t && (t.nodeName === 'LINK' || t.nodeName === 'STYLE')) scheduleScan();
  }, true);

  // --------------------------------------------------------- base styles
  // Applied immediately to avoid a white flash and to cover things the
  // stylesheet rewrite can't reach (native controls, SVG chart attributes).
  const BASE_CSS = `
    html { color-scheme: dark; background: #1a1a1a !important; }
    body { background-color: #1a1a1a; color: #d6dadb; }
    ::selection { background: #0d5f87; color: #fff; }
    input, textarea, select { color-scheme: dark; }
    input::placeholder, textarea::placeholder { color: #7f8a90 !important; }
    /* Highcharts / d3 draw with SVG attributes, not CSS */
    .highcharts-background, .highcharts-plot-background { fill: transparent !important; }
    .highcharts-container text, .highcharts-title, .highcharts-subtitle,
    .highcharts-axis-labels text, .highcharts-legend-item text { fill: #cfd4d6 !important; }
    .highcharts-grid-line { stroke: #3a3f42 !important; }
    /* Dim photos and logos a touch so they don't glare */
    img:not([src$=".svg"]) { filter: brightness(0.9); }
    /* Scrollbars */
    * { scrollbar-color: #4a5256 #1f2224; }
  `;

  function injectBase() {
    if (document.querySelector(`style[${MARK}="base"]`)) return;
    const st = document.createElement('style');
    st.setAttribute(MARK, 'base');
    st.textContent = BASE_CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function start() {
    injectBase();
    observer.observe(document.documentElement || document, OBS_OPTS);
    scheduleScan();
  }

  if (document.documentElement) start();
  else document.addEventListener('readystatechange', start, { once: true });

  document.addEventListener('DOMContentLoaded', () => {
    // Re-append base so it lands after the app's own <link> tags in <head>.
    const b = document.querySelector(`style[${MARK}="base"]`);
    if (b && document.head && b.parentNode !== document.head) document.head.appendChild(b);
    processTree(document.documentElement);
    scheduleScan();
  });
  window.addEventListener('load', scheduleScan);
})();
