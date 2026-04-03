import * as React from "react";
import { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence } from "framer-motion/dist/framer-motion";
import McpLintItem from "./McpLintItem";

interface McpLintError {
  nodeId: string;
  nodeName: string;
  message: string;
  category: string;
  value?: string;
  matches?: any[];
  fillColor?: string;
}

interface IgnoredError {
  nodeId: string;
  category: string;
  value: string;
}

const CATEGORIES = {
  fill: "Fill", text: "Text", stroke: "Stroke", effects: "Effects",
  naming: "Naming", autolayout: "Auto Layout", depth: "Depth", component: "Component"
};

const CATEGORY_COLORS = {
  fill: "#18A0FB", text: "#F24822", stroke: "#E8833A", effects: "#9747FF",
  naming: "#FFC700", autolayout: "#7B61FF", depth: "#B3B3B3", component: "#1BC47D"
};

function McpLint() {
  const [errors, setErrors] = useState<McpLintError[]>([]);
  const [ignoredErrors, setIgnoredErrors] = useState<IgnoredError[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [activeFilter, setActiveFilter] = useState("All");
  const lastSelectionRef = useRef("page");
  const debounceRef = useRef<any>(null);

  // Fetch ignored errors on mount
  useEffect(() => {
    parent.postMessage({ pluginMessage: { type: "mcp-fetch-ignored" } }, "*");
  }, []);

  // Message listener
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const msg = event.data.pluginMessage;
      if (!msg) return;

      if (msg.type === "mcp-lint-result") {
        setErrors(msg.errors || []);
        setStatus("done");
      }

      if (msg.type === "mcp-ignored-fetched") {
        try {
          const parsed = JSON.parse(msg.storage);
          if (Array.isArray(parsed)) setIgnoredErrors(parsed);
        } catch { /* ignore parse error */ }
      }

      if (msg.type === "mcp-ignored-cleared") {
        setIgnoredErrors([]);
      }

      if (msg.type === "mcp-lint-change") {
        // Debounce re-lint on document change
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
          if (status === "done") {
            parent.postMessage({
              pluginMessage: { type: "run-mcp-lint", selection: lastSelectionRef.current }
            }, "*");
          }
        }, 300);
      }
    };

    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [status]);

  const runLint = useCallback((selection: string) => {
    lastSelectionRef.current = selection;
    setStatus("loading");
    setErrors([]);
    parent.postMessage({ pluginMessage: { type: "run-mcp-lint", selection } }, "*");
  }, []);

  const selectNode = useCallback((nodeId: string) => {
    parent.postMessage({ pluginMessage: { type: "select-node", nodeId } }, "*");
  }, []);

  const applyFix = useCallback((error: McpLintError, matchIndex: number) => {
    const match = error.matches[matchIndex];
    parent.postMessage({
      pluginMessage: {
        type: "mcp-apply-fix",
        nodeId: error.nodeId, styleId: match.id, styleKey: match.key,
        category: error.category
      }
    }, "*");
  }, []);

  const ignoreError = useCallback((error: McpLintError) => {
    const key: IgnoredError = {
      nodeId: error.nodeId, category: error.category, value: error.value || ""
    };
    const updated = [...ignoredErrors, key];
    setIgnoredErrors(updated);
    parent.postMessage({ pluginMessage: { type: "mcp-update-ignored", ignoredErrors: updated } }, "*");
  }, [ignoredErrors]);

  const clearIgnored = useCallback(() => {
    parent.postMessage({ pluginMessage: { type: "mcp-clear-ignored" } }, "*");
  }, []);

  // Filter out ignored
  const isIgnored = (e: McpLintError) =>
    ignoredErrors.some(ig => ig.nodeId === e.nodeId && ig.category === e.category && ig.value === (e.value || ""));

  const visibleErrors = errors.filter(e => !isIgnored(e));
  const filteredErrors = activeFilter === "All"
    ? visibleErrors
    : visibleErrors.filter(e => e.category === activeFilter);

  const counts: Record<string, number> = {};
  visibleErrors.forEach(e => { counts[e.category] = (counts[e.category] || 0) + 1; });
  const totalCount = visibleErrors.length;

  return (
    <div className="mcp-lint">
      {/* Header */}
      <div className="mcp-lint__header">
        <span className="mcp-lint__title">MCP Lint</span>
      </div>

      {/* Actions */}
      <div className="mcp-lint__actions">
        <button className="button button--primary button--flex" onClick={() => runLint("user")}>
          Lint Selection
        </button>
        <button className="button button--primary-outline button--flex" onClick={() => runLint("page")}>
          Lint Page
        </button>
      </div>

      {/* Summary */}
      {status === "done" && (
        <div className="mcp-lint__summary">
          <span>
            {totalCount === 0 ? "No issues found" : totalCount + " issue" + (totalCount !== 1 ? "s" : "") + " found"}
          </span>
          {ignoredErrors.length > 0 && (
            <button className="mcp-lint__clear-btn" onClick={clearIgnored}>
              {ignoredErrors.length} ignored · Clear
            </button>
          )}
        </div>
      )}

      {/* Filters */}
      {status === "done" && totalCount > 0 && (
        <div className="mcp-lint__filters">
          {["All", ...Object.keys(CATEGORIES)].map(f => {
            const count = f === "All" ? totalCount : counts[f] || 0;
            if (f !== "All" && count === 0) return null;
            return (
              <button key={f}
                className={"mcp-lint__pill" + (activeFilter === f ? " mcp-lint__pill--active" : "")}
                onClick={() => setActiveFilter(f)}
                style={activeFilter === f && f !== "All" ? { borderColor: CATEGORY_COLORS[f], color: CATEGORY_COLORS[f] } : {}}>
                {f === "All" ? "All" : CATEGORIES[f]} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* States */}
      {status === "loading" && <div className="mcp-lint__status">Scanning...</div>}
      {status === "idle" && (
        <div className="mcp-lint__status">Select layers and click "Lint Selection" to check MCP readiness.</div>
      )}
      {status === "done" && totalCount === 0 && (
        <div className="mcp-lint__status mcp-lint__status--success">All clear!</div>
      )}

      {/* Error list */}
      {status === "done" && filteredErrors.length > 0 && (
        <ul className="mcp-lint__list">
          <AnimatePresence>
            {filteredErrors.map((error, i) => (
              <McpLintItem
                key={error.nodeId + "-" + error.category + "-" + i}
                error={error}
                index={i}
                onSelect={selectNode}
                onApply={applyFix}
                onIgnore={ignoreError}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

export default McpLint;
