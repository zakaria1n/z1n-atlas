import type { TreeNode } from "./file-tree";
import { FileIcon, FolderIcon } from "@/features/workspace/file-icon";

type Props = {
  nodes: TreeNode[];
  onSelect: (path: string) => void;
  expanded?: boolean;
  selectedPath?: string | null;
};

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
                <FolderIcon open={false} />
                <span className="folder-open-icon" aria-hidden="true">
                  <FolderIcon open={true} />
                </span>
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
              <FileIcon path={node.name} />
              {node.name}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
