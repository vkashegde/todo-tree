/**
 * Defines the data model and logic for the "TODO Explorer" tree view.
 *
 * Responsibilities:
 * - Scan the current workspace for TODO comments.
 * - Represent TODOs as a simple two-level tree: file -> TODOs in that file.
 * - Expose the data through VS Code's TreeDataProvider API.
 */

import * as vscode from "vscode";

/**
 * A small in-memory representation of a single TODO found in a file.
 */
interface TodoEntry {
  fileUri: vscode.Uri; // Location of the file containing the TODO.
  line: number; // Zero-based line number where the TODO was found.
  text: string; // The full line text for display.
}

/**
 * A tree node representing either:
 * - a file (parent node), or
 * - an individual TODO (child node).
 *
 * We use a discriminated union to keep this simple and type-safe.
 */
type TodoNode =
  | {
      kind: "file";
      fileUri: vscode.Uri;
      children: TodoEntry[];
    }
  | {
      kind: "todo";
      parentFileUri: vscode.Uri;
      entry: TodoEntry;
    };

/**
 * Tree item that VS Code can actually render in the view.
 * This wraps our internal `TodoNode` and describes how it should look/behave in the UI.
 */
export class TodoTreeItem extends vscode.TreeItem {
  constructor(
    public readonly node: TodoNode // Keep a reference to the underlying data.
  ) {
    // The label shown in the tree panel.
    super(
      node.kind === "file"
        ? vscode.workspace.asRelativePath(node.fileUri)
        : node.entry.text.trim(),
      node.kind === "file"
        ? vscode.TreeItemCollapsibleState.Collapsed
        : vscode.TreeItemCollapsibleState.None
    );

    if (node.kind === "file") {
      // For file nodes, show a file icon and make them collapsible.
      this.resourceUri = node.fileUri;
      this.contextValue = "todoFile";
    } else {
      // For TODO nodes, show a simple text icon.
      this.contextValue = "todoItem";
      this.description = `Line ${node.entry.line + 1}`;

      // When the TODO item is clicked, open the file and reveal the line.
      this.command = {
        title: "Open TODO Location",
        command: "vscode.open",
        arguments: [
          node.entry.fileUri,
          {
            selection: new vscode.Range(
              node.entry.line,
              0,
              node.entry.line,
              Number.MAX_SAFE_INTEGER
            ),
          } satisfies vscode.TextDocumentShowOptions,
        ],
      };
    }
  }
}

/**
 * Implementation of the TreeDataProvider interface.
 * VS Code calls into this class whenever it needs to render or refresh the view.
 */
export class TodoTreeDataProvider
  implements vscode.TreeDataProvider<TodoTreeItem>
{
  // Keeps the current snapshot of the tree (file nodes at the root).
  private readonly rootNodes: TodoNode[] = [];

  // VS Code listens to this event to know when it should refresh the tree view.
  private readonly _onDidChangeTreeData =
    new vscode.EventEmitter<TodoTreeItem | undefined | null | void>();

  // Public event VS Code subscribes to.
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  /**
   * Triggers a full rescan of the workspace and notifies VS Code that
   * the tree data has changed.
   */
  async refresh(): Promise<void> {
    const nodes = await this.scanWorkspaceForTodos();

    // Replace the current data with the new scan results.
    this.rootNodes.length = 0;
    this.rootNodes.push(...nodes);

    // Let VS Code know that everything may have changed.
    this._onDidChangeTreeData.fire();
  }

  /**
   * Helper used by the extension's entry point to optionally reveal a first item.
   * Returns `undefined` if there is currently nothing to show.
   */
  async getFirstTodoItem(): Promise<TodoTreeItem | undefined> {
    // If we haven't scanned yet, do a quick scan to populate.
    if (this.rootNodes.length === 0) {
      await this.refresh();
    }

    // Find the first TODO child we can.
    for (const node of this.rootNodes) {
      if (node.kind === "file" && node.children.length > 0) {
        return new TodoTreeItem({
          kind: "todo",
          parentFileUri: node.fileUri,
          entry: node.children[0],
        });
      }
    }
    return undefined;
  }

  /**
   * VS Code calls this to get the visual item representation for each node.
   */
  getTreeItem(element: TodoTreeItem): vscode.TreeItem {
    return element;
  }

  /**
   * VS Code calls this to get the children of a given node.
   * - If `element` is undefined, we are at the root level and should return file nodes.
   * - If `element` is a file node, we should return its TODO children.
   */
  getChildren(element?: TodoTreeItem): Thenable<TodoTreeItem[]> {
    if (!element) {
      // Root level: return all file nodes.
      const fileNodes = this.rootNodes.filter((n) => n.kind === "file");
      return Promise.resolve(
        fileNodes.map((node) => new TodoTreeItem(node as TodoNode))
      );
    }

    const node = element.node;

    if (node.kind === "file") {
      // File level: return TODO nodes under this file.
      const children = node.children.map(
        (entry) =>
          new TodoTreeItem({
            kind: "todo",
            parentFileUri: node.fileUri,
            entry,
          })
      );
      return Promise.resolve(children);
    }

    // TODO nodes have no children.
    return Promise.resolve([]);
  }

  /**
   * Core logic: scan the workspace for text files and extract lines containing "TODO".
   *
   * This is intentionally simple so you can easily understand and extend it:
   * - We only scan a small set of common code/text file extensions.
   * - We look for the substring "TODO" (case-sensitive) in each line.
   */
  private async scanWorkspaceForTodos(): Promise<TodoNode[]> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return [];
    }

    // We limit the glob to a small set of extensions to keep the demo fast and focused.
    const includePattern = "**/*.{ts,tsx,js,jsx,py,java,cs,go,rs,cpp,c,h,hpp,md,txt}";
    // Skip typical large / generated folders.
    const excludePattern =
      "**/{node_modules,.git,dist,build,out,.vscode,.idea}/**";

    const files = await vscode.workspace.findFiles(
      includePattern,
      excludePattern
    );

    const fileNodes: TodoNode[] = [];

    // Read each file and collect any lines that contain "TODO".
    for (const fileUri of files) {
      const document = await vscode.workspace.openTextDocument(fileUri);
      const entries: TodoEntry[] = [];

      for (let line = 0; line < document.lineCount; line++) {
        const lineText = document.lineAt(line).text;

        // Simple heuristic: look for the string "TODO" anywhere on the line.
        // You could enhance this by using a regex or supporting tags like "FIXME".
        if (lineText.includes("TODO")) {
          entries.push({
            fileUri,
            line,
            text: lineText,
          });
        }
      }

      if (entries.length > 0) {
        fileNodes.push({
          kind: "file",
          fileUri,
          children: entries,
        });
      }
    }

    // Sort files alphabetically by path for a stable view.
    fileNodes.sort((a, b) => {
      const aPath =
        a.kind === "file"
          ? a.fileUri.fsPath
          : a.parentFileUri.fsPath;
      const bPath =
        b.kind === "file"
          ? b.fileUri.fsPath
          : b.parentFileUri.fsPath;
      return aPath.localeCompare(bPath);
    });

    return fileNodes;
  }
}


