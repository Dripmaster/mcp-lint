import { runAllLintRules } from "./lintRules";

figma.showUI(__html__, { width: 360, height: 580 });
figma.skipInvisibleInstanceChildren = true;

// ── Document UUID for per-document ignore storage ────────────────

function getDocumentUUID(): string {
  let uuid = figma.root.getPluginData("documentUUID");
  if (!uuid) {
    uuid = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
    figma.root.setPluginData("documentUUID", uuid);
  }
  return uuid;
}

const documentUUID = getDocumentUUID();
const storageKey = "mcpIgnored_" + documentUUID;

// ── Real-time update on document change ──────────────────────────

figma.on("documentchange", () => {
  figma.ui.postMessage({ type: "mcp-lint-change" });
});

// ── Message handler ──────────────────────────────────────────────

figma.ui.onmessage = (msg: any) => {
  if (msg.type === "close") {
    figma.closePlugin();
    return;
  }

  if (msg.type === "run-mcp-lint") {
    try {
      let nodes: readonly any[];
      if (msg.selection === "page") {
        nodes = figma.currentPage.children;
      } else {
        nodes = figma.currentPage.selection.length > 0
          ? figma.currentPage.selection
          : figma.currentPage.children;
      }
      const errors = runAllLintRules(nodes);
      figma.ui.postMessage({ type: "mcp-lint-result", errors: errors });
    } catch (e) {
      figma.ui.postMessage({ type: "mcp-lint-result", errors: [] });
    }
    return;
  }

  if (msg.type === "select-node") {
    try {
      const node = figma.getNodeById(msg.nodeId);
      if (node) {
        figma.currentPage.selection = [node as SceneNode];
        figma.viewport.scrollAndZoomIntoView([node]);
      }
    } catch { /* node may have been deleted */ }
    return;
  }

  if (msg.type === "mcp-apply-fix") {
    (async () => {
      try {
        const node = figma.getNodeById(msg.nodeId);
        if (!node) return;
        let style = figma.getStyleById(msg.styleId);
        if (!style && msg.styleKey) {
          style = await figma.importStyleByKeyAsync(msg.styleKey);
        }
        if (!style) {
          figma.notify("Style not found", { timeout: 750 });
          return;
        }
        const n = node as any;
        if (msg.category === "fill")    n.fillStyleId = style.id;
        if (msg.category === "stroke")  n.strokeStyleId = style.id;
        if (msg.category === "text")    n.textStyleId = style.id;
        if (msg.category === "effects") n.effectStyleId = style.id;
        figma.notify("Applied \"" + style.name + "\"", { timeout: 750 });
      } catch {
        figma.notify("Failed to apply style", { timeout: 750 });
      }
    })();
    return;
  }

  if (msg.type === "mcp-fetch-ignored") {
    figma.clientStorage.getAsync(storageKey).then(result => {
      figma.ui.postMessage({
        type: "mcp-ignored-fetched",
        storage: result || "[]"
      });
    });
    return;
  }

  if (msg.type === "mcp-update-ignored") {
    figma.clientStorage.setAsync(storageKey, JSON.stringify(msg.ignoredErrors));
    return;
  }

  if (msg.type === "mcp-clear-ignored") {
    figma.clientStorage.setAsync(storageKey, "[]");
    figma.ui.postMessage({ type: "mcp-ignored-cleared" });
    figma.notify("Cleared ignored errors", { timeout: 750 });
    return;
  }
};
