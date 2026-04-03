import * as React from "react";
import { motion } from "framer-motion/dist/framer-motion";

interface McpLintError {
  nodeId: string;
  nodeName: string;
  message: string;
  category: string;
  value?: string;
  matches?: any[];
  fillColor?: string;
}

const CATEGORIES = {
  fill:       { label: "Fill",        color: "#18A0FB" },
  text:       { label: "Text",        color: "#F24822" },
  stroke:     { label: "Stroke",      color: "#E8833A" },
  effects:    { label: "Effects",     color: "#9747FF" },
  naming:     { label: "Naming",      color: "#FFC700" },
  autolayout: { label: "Auto Layout", color: "#7B61FF" },
  depth:      { label: "Depth",       color: "#B3B3B3" },
  component:  { label: "Component",   color: "#1BC47D" }
};

interface Props {
  error: McpLintError;
  index: number;
  onSelect: (nodeId: string) => void;
  onApply: (error: McpLintError, matchIndex: number) => void;
  onIgnore: (error: McpLintError) => void;
}

function McpLintItem({ error, index, onSelect, onApply, onIgnore }: Props) {
  const cat = CATEGORIES[error.category] || { label: error.category, color: "#999" };
  const hasMatches = error.matches && error.matches.length > 0;

  return (
    <motion.li
      className="mcp-lint-item"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, delay: Math.min(index * 0.02, 0.3) }}
    >
      <div className="mcp-lint-item__main" onClick={() => onSelect(error.nodeId)}>
        <span className="mcp-lint-item__badge" style={{ background: cat.color }}>
          {cat.label}
        </span>
        <div className="mcp-lint-item__body">
          <span className="mcp-lint-item__name">{error.nodeName}</span>
          <span className="mcp-lint-item__message">{error.message}</span>
          {error.value && (
            <span className="mcp-lint-item__value">
              {error.fillColor && (
                <span className="mcp-lint-item__color-dot" style={{ background: error.fillColor }} />
              )}
              {error.value}
            </span>
          )}
        </div>
        <button
          className="mcp-lint-item__ignore"
          onClick={e => { e.stopPropagation(); onIgnore(error); }}
          title="Ignore"
        >
          ✕
        </button>
      </div>

      {hasMatches && (
        <div className="mcp-lint-item__matches">
          {error.matches.slice(0, 3).map((match, mi) => (
            <div key={mi} className="mcp-lint-item__match">
              <span className="mcp-lint-item__match-name">{match.name}</span>
              <button
                className="mcp-lint-item__fix-btn"
                onClick={e => { e.stopPropagation(); onApply(error, mi); }}
              >
                Apply
              </button>
            </div>
          ))}
        </div>
      )}
    </motion.li>
  );
}

export default McpLintItem;
