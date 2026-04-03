// Every Figma node property that can return figma.mixed (a Symbol)
// must go through these guards before use.

export function isMixed(v: any): boolean {
  return typeof v === "symbol";
}

export function hasProp(node: any, prop: string): boolean {
  try {
    return prop in node && node[prop] !== undefined;
  } catch {
    return false;
  }
}

export function isBoundToVariable(node: any, prop: string): boolean {
  try {
    if (!hasProp(node, "boundVariables")) return false;
    const bv = node.boundVariables;
    if (!bv || typeof bv !== "object") return false;
    return bv[prop] !== undefined;
  } catch {
    return false;
  }
}

export function safeFills(node: any): readonly any[] | null {
  if (!hasProp(node, "fills")) return null;
  if (isMixed(node.fills)) return null;
  return node.fills;
}

export function safeStrokes(node: any): readonly any[] | null {
  if (!hasProp(node, "strokes")) return null;
  if (isMixed(node.strokes)) return null;
  return node.strokes;
}

export function safeEffects(node: any): readonly any[] | null {
  if (!hasProp(node, "effects")) return null;
  if (isMixed(node.effects)) return null;
  return node.effects;
}

export function safeStyleId(node: any, prop: string): string {
  if (!hasProp(node, prop)) return "";
  const val = node[prop];
  if (isMixed(val)) return "__mixed__";
  return val || "";
}

export function fillToHex(fill: any): string {
  try {
    if (fill.type === "SOLID") {
      const r = Math.round(fill.color.r * 255).toString(16).padStart(2, "0");
      const g = Math.round(fill.color.g * 255).toString(16).padStart(2, "0");
      const b = Math.round(fill.color.b * 255).toString(16).padStart(2, "0");
      return "#" + r + g + b;
    }
    return fill.type || "gradient";
  } catch {
    return "unknown";
  }
}

export function paintMatches(stylePaint: any, nodePaint: any): boolean {
  if (!stylePaint || !nodePaint) return false;
  if (stylePaint.type !== nodePaint.type) return false;
  if (stylePaint.type === "SOLID") {
    const t = 0.001;
    const a = stylePaint.color;
    const b = nodePaint.color;
    if (!a || !b) return false;
    return Math.abs(a.r - b.r) < t && Math.abs(a.g - b.g) < t && Math.abs(a.b - b.b) < t;
  }
  return false;
}
