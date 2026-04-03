# MCP Lint

Figma plugin that checks design files for MCP (Model Context Protocol) code generation readiness.

Based on [Figma MCP Server Guide](https://github.com/figma/mcp-server-guide) best practices.

## What it checks

### MCP Rules
| Rule | Description |
|------|-------------|
| **Naming** | Detects default layer names (Frame 1, Group 5, etc.) |
| **Auto Layout** | Frames without auto layout (skips page-level) |
| **Depth** | Nesting deeper than 6 levels |
| **Component** | Layers named like components but not using instances |

### Style Rules
| Rule | Description |
|------|-------------|
| **Fill** | Missing fill style (with auto-fix matching) |
| **Stroke** | Missing stroke style (with auto-fix matching) |
| **Text** | Missing text style (with auto-fix matching) |
| **Effects** | Missing effect style |

## Features
- Lint selection or entire page
- Click error to select + zoom to layer in Figma
- Auto-fix: Apply matched local style via button
- Real-time re-lint on document change
- Ignore errors (persisted per document)
- Category filter pills

## Development

```bash
npm install
npm run build            # Production build
npm run build:watch      # Watch mode
```

### Load in Figma
1. Figma → Plugins → Development → Import plugin from manifest
2. Select `manifest.json` from this project
