import type { TreeNode } from "./file-tree";

type Props = {
  nodes: TreeNode[];
  onSelect: (path: string) => void;
  expanded?: boolean;
  selectedPath?: string | null;
};
function fileType(name: string) {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  const labels: Record<string, string> = {
    py: "PY",
    js: "JS",
    jsx: "JSX",
    ts: "TS",
    tsx: "TSX",
    json: "{}",
    html: "<> ",
    css: "CSS",
    sql: "SQL",
    md: "MD",
    yml: "YML",
    yaml: "YML",
  };
  return labels[extension] ?? "FILE";
}
export function FileTree({
  nodes,
  onSelect,
  expanded = false,
  selectedPath,
}: Props) {
  return (
    <ul className="file-tree">
      {nodes.map((node) => (
        <li key={node.path}>
          {node.kind === "directory" ? (
            <details open={expanded}>
              <summary>
                <span className="folder-icon" aria-hidden="true" />
                {node.name}
              </summary>
              <FileTree
                nodes={node.children}
                onSelect={onSelect}
                expanded={expanded}
                selectedPath={selectedPath}
              />
            </details>
          ) : (
            <button
              type="button"
              onClick={() => onSelect(node.path)}
              aria-label={node.path}
              title={node.path}
              aria-current={selectedPath === node.path ? "true" : undefined}
            >
              <span className="file-kind" aria-hidden="true">
                {fileType(node.name)}
              </span>
              {node.name}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
