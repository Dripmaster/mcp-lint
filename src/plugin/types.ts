export interface McpLintError {
  nodeId: string;
  nodeName: string;
  message: string;
  category: string;
  value?: string;
  matches?: StyleMatch[];
  fillColor?: string;
}

export interface StyleMatch {
  name: string;
  id: string;
  key: string;
  value: string;
  source: string;
}

export interface IgnoredError {
  nodeId: string;
  category: string;
  value: string;
}
