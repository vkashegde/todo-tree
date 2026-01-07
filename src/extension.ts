/**
 * The main entry point for the "Simple TODO Explorer" VS Code extension.
 *
 * VS Code loads this file (see "main" in package.json) and calls the exported
 * `activate` function when the extension is first activated.
 *
 * This file is intentionally small and mostly wires up:
 * - the TODO tree view
 * - the "Refresh" command
 */

import * as vscode from "vscode";
import { TodoTreeDataProvider } from "./todoTreeDataProvider";

// This function is called once when the extension is activated for the first time.
// Reason for activation: the first time the user opens the "TODO Explorer" view
// or runs the "TODO Explorer: Refresh" command (see activationEvents in package.json).
export function activate(context: vscode.ExtensionContext) {
  // Create a single instance of our tree data provider.
  const todoTreeDataProvider = new TodoTreeDataProvider();

  // Register the tree data provider so that VS Code knows how to populate the view.
  // The "todoExplorerView" string must match the id defined in package.json.
  const treeView = vscode.window.createTreeView("todoExplorerView", {
    treeDataProvider: todoTreeDataProvider,
  });

  // Register a command that simply re-scans the workspace for TODOs.
  // The command id must match the one contributed in package.json.
  const refreshCommand = vscode.commands.registerCommand(
    "todoExplorer.refresh",
    async () => {
      await todoTreeDataProvider.refresh();
      // Optionally reveal the first item after refresh, purely for demo purposes.
      const firstItem = await todoTreeDataProvider.getFirstTodoItem();
      if (firstItem) {
        treeView.reveal(firstItem, { focus: false, select: false });
      }
    }
  );

  // Optional quality-of-life: automatically refresh when a file is saved.
  const onSaveListener = vscode.workspace.onDidSaveTextDocument(async () => {
    await todoTreeDataProvider.refresh();
  });

  // Keep track of disposables so VS Code can clean them up
  // when the extension is deactivated or reloaded.
  context.subscriptions.push(treeView, refreshCommand, onSaveListener);

  // Do an initial scan as soon as the extension activates so the view is not empty.
  // We deliberately do this after everything is wired up.
  void todoTreeDataProvider.refresh();
}

// This function is called when the extension is deactivated.
// We don't need any custom cleanup logic because we registered
// all disposables in `context.subscriptions` above.
export function deactivate() {
  // Intentionally left empty.
}


