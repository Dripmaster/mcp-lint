import { McpLintError } from "./types";
import {
  isMixed, hasProp, isBoundToVariable,
  safeFills, safeStrokes, safeEffects,
  safeStyleId, fillToHex, paintMatches
} from "./safeAccess";

// ── Style Collection (safe) ─────────────────────────────────────

function collectLocalPaintStyles(): any[] {
  try {
    return figma.getLocalPaintStyles().map(s => {
      try {
        return {
          id: s.id, key: s.key, name: s.name,
          paint: s.paints && s.paints[0] ? s.paints[0] : null
        };
      } catch { return null; }
    }).filter(Boolean);
  } catch { return []; }
}

function collectLocalTextStyles(): any[] {
  try {
    return figma.getLocalTextStyles().map(s => {
      try {
        return {
          id: s.id, key: s.key, name: s.name,
          fontFamily: s.fontName ? s.fontName.family : "",
          fontStyle: s.fontName ? s.fontName.style : "",
          fontSize: s.fontSize
        };
      } catch { return null; }
    }).filter(Boolean);
  } catch { return []; }
}

function collectLocalEffectStyles(): any[] {
  try {
    return figma.getLocalEffectStyles().map(s => {
      try {
        return { id: s.id, key: s.key, name: s.name, effects: s.effects };
      } catch { return null; }
    }).filter(Boolean);
  } catch { return []; }
}

// ── Constants ────────────────────────────────────────────────────

const DEFAULT_NAME_PATTERNS = [
  /^Frame \d+$/, /^Group \d+$/, /^Rectangle \d+$/, /^Ellipse \d+$/,
  /^Line \d+$/, /^Star \d+$/, /^Polygon \d+$/, /^Vector \d+$/,
  /^Vector$/, /^Text$/, /^Section \d+$/, /^Image \d*$/,
  /^Boolean \d*$/, /^Slice \d+$/
];

const COMPONENT_KEYWORDS = [
  "button", "btn", "card", "badge", "tag", "chip", "avatar", "icon",
  "input", "checkbox", "radio", "toggle", "switch", "tab",
  "modal", "dialog", "tooltip", "dropdown", "select",
  "nav", "header", "footer", "sidebar"
];

const MAX_DEPTH = 6;
const SKIP_STYLE_TYPES = new Set(["SLICE", "GROUP"]);

// ── Lint Context ─────────────────────────────────────────────────

interface LintContext {
  paintStyles: any[];
  textStyles: any[];
  effectStyles: any[];
}

// ── MCP Rules ────────────────────────────────────────────────────

function checkNaming(node: any, errors: McpLintError[]) {
  if (DEFAULT_NAME_PATTERNS.some(p => p.test(node.name))) {
    errors.push({
      nodeId: node.id, nodeName: node.name,
      message: "Default layer name — rename semantically",
      category: "naming", value: node.name
    });
  }
}

function checkAutoLayout(node: any, errors: McpLintError[]) {
  if (node.type !== "FRAME" && node.type !== "COMPONENT") return;
  if (node.parent && node.parent.type === "PAGE") return;
  if (!("children" in node) || !node.children || node.children.length === 0) return;
  try {
    if (node.layoutMode === "NONE") {
      errors.push({
        nodeId: node.id, nodeName: node.name,
        message: "No auto layout — use for responsive intent",
        category: "autolayout", value: "Static frame"
      });
    }
  } catch { /* layoutMode may not exist on some nodes */ }
}

function checkDepth(node: any, depth: number, errors: McpLintError[]) {
  if (depth > MAX_DEPTH) {
    errors.push({
      nodeId: node.id, nodeName: node.name,
      message: "Nested " + depth + " levels deep (max " + MAX_DEPTH + ")",
      category: "depth", value: depth + " levels"
    });
  }
}

function checkComponentUsage(node: any, errors: McpLintError[]) {
  if (node.type === "INSTANCE" || node.type === "COMPONENT" || node.type === "COMPONENT_SET") return;
  const lower = node.name.toLowerCase();
  const kw = COMPONENT_KEYWORDS.find(k => lower === k || lower.includes(k));
  if (kw) {
    errors.push({
      nodeId: node.id, nodeName: node.name,
      message: "Looks like \"" + kw + "\" but is plain " + node.type,
      category: "component", value: node.type
    });
  }
}

// ── Style Rules ──────────────────────────────────────────────────

function checkFillStyle(node: any, ctx: LintContext, errors: McpLintError[]) {
  if (isBoundToVariable(node, "fills")) return;
  const fills = safeFills(node);
  if (!fills || fills.length === 0) return;
  if (fills[0].visible === false) return;
  if (fills[0].type === "IMAGE" || fills[0].type === "VIDEO") return;

  const sid = safeStyleId(node, "fillStyleId");
  if (sid === "__mixed__") return;
  if (sid !== "") return;

  const hex = fillToHex(fills[0]);
  const matches = ctx.paintStyles
    .filter(s => s.paint && paintMatches(s.paint, fills[0]))
    .map(s => ({ name: s.name, id: s.id, key: s.key, value: s.name, source: "Local" }));

  errors.push({
    nodeId: node.id, nodeName: node.name,
    message: "Missing fill style", category: "fill",
    value: hex, fillColor: hex,
    matches: matches.length > 0 ? matches : undefined
  });
}

function checkStrokeStyle(node: any, ctx: LintContext, errors: McpLintError[]) {
  if (isBoundToVariable(node, "strokes")) return;
  const strokes = safeStrokes(node);
  if (!strokes || strokes.length === 0) return;
  if (!node.visible) return;

  const sid = safeStyleId(node, "strokeStyleId");
  if (sid === "__mixed__") return;
  if (sid !== "") return;

  const hex = fillToHex(strokes[0]);
  const matches = ctx.paintStyles
    .filter(s => s.paint && paintMatches(s.paint, strokes[0]))
    .map(s => ({ name: s.name, id: s.id, key: s.key, value: s.name, source: "Local" }));

  errors.push({
    nodeId: node.id, nodeName: node.name,
    message: "Missing stroke style", category: "stroke",
    value: hex, fillColor: hex,
    matches: matches.length > 0 ? matches : undefined
  });
}

function checkTextStyle(node: any, ctx: LintContext, errors: McpLintError[]) {
  if (node.type !== "TEXT") return;
  if (!node.visible) return;

  const sid = safeStyleId(node, "textStyleId");
  if (sid === "__mixed__") {
    errors.push({
      nodeId: node.id, nodeName: node.name,
      message: "Mixed text styles", category: "text", value: "Mixed"
    });
    return;
  }
  if (sid !== "") return;

  let fontInfo = "unknown";
  try {
    if (!isMixed(node.fontName) && !isMixed(node.fontSize)) {
      fontInfo = node.fontName.family + " " + node.fontName.style + " " + node.fontSize;
    } else {
      fontInfo = "Mixed fonts";
    }
  } catch { /* keep unknown */ }

  const matches = ctx.textStyles.filter(s => {
    try {
      if (isMixed(node.fontName) || isMixed(node.fontSize)) return false;
      return s.fontFamily === node.fontName.family &&
             s.fontStyle === node.fontName.style &&
             s.fontSize === node.fontSize;
    } catch { return false; }
  }).map(s => ({ name: s.name, id: s.id, key: s.key, value: s.name, source: "Local" }));

  errors.push({
    nodeId: node.id, nodeName: node.name,
    message: "Missing text style", category: "text",
    value: fontInfo,
    matches: matches.length > 0 ? matches : undefined
  });
}

function checkEffectStyle(node: any, ctx: LintContext, errors: McpLintError[]) {
  const effects = safeEffects(node);
  if (!effects || effects.length === 0) return;
  if (!node.visible) return;

  const sid = safeStyleId(node, "effectStyleId");
  if (sid === "__mixed__") return;
  if (sid !== "") return;

  let desc = "effect";
  try {
    const e = effects[0];
    const type = String(e.type || "").replace(/_/g, " ").toLowerCase();
    desc = type + " " + (e.radius || 0) + "px";
  } catch { /* keep default */ }

  errors.push({
    nodeId: node.id, nodeName: node.name,
    message: "Missing effects style", category: "effects",
    value: desc
  });
}

// ── Main Entry ───────────────────────────────────────────────────

export function runAllLintRules(nodes: readonly any[]): McpLintError[] {
  const errors: McpLintError[] = [];
  const ctx: LintContext = {
    paintStyles: collectLocalPaintStyles(),
    textStyles: collectLocalTextStyles(),
    effectStyles: collectLocalEffectStyles()
  };

  function walk(node: any, depth: number) {
    try {
      if (node.locked || node.visible === false) return;

      checkNaming(node, errors);
      checkAutoLayout(node, errors);
      checkDepth(node, depth, errors);
      checkComponentUsage(node, errors);

      if (!SKIP_STYLE_TYPES.has(node.type)) {
        checkFillStyle(node, ctx, errors);
        checkStrokeStyle(node, ctx, errors);
        checkTextStyle(node, ctx, errors);
        checkEffectStyle(node, ctx, errors);
      }

      if ("children" in node && node.children) {
        for (const child of node.children) {
          walk(child, depth + 1);
        }
      }
    } catch { /* skip problematic node */ }
  }

  for (const node of nodes) {
    walk(node, 0);
  }
  return errors;
}
