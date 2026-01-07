## Simple TODO Explorer (VS Code Extension)

This is a **minimal, heavily commented** VS Code extension whose only job is:

- **Scan the current workspace for `TODO` comments** in common text / code files.
- **Show the results in a dedicated tree view** (`TODO Explorer`) in the Explorer pane.
- Let you **click a TODO to jump straight to its line**.

The goal is to make the code easy to read and extend, not to be feature-complete.

---

### Project structure

- **`package.json`**: Declares this as a VS Code extension.
  - Tells VS Code:
    - What the extension is called.
    - Which file to load as the main entry point (`out/extension.js`).
    - Which **commands** and **views** it contributes.
    - When it should be **activated** (on view open / command run).
- **`tsconfig.json`**: TypeScript configuration.
  - Compiles all files in `src/` to JavaScript in the `out/` directory.
  - Enables strict type checking and source maps for debugging.
- **`.vscodeignore`**: Tells VS Code which files/folders **not** to ship inside the `.vsix`.
  - Keeps the extension package small (skips `src`, `node_modules`, etc.).
- **`.gitignore`**: Standard Node / TypeScript / VS Code ignores.
- **`src/extension.ts`**: **Main entry point**.
  - Exports the `activate` and `deactivate` functions VS Code calls.
  - Creates the TODO tree view.
  - Wires up the **Refresh** command and an **on-save auto-refresh**.
- **`src/todoTreeDataProvider.ts`**: **Core logic + data model**.
  - Scans the workspace for files and extracts lines that contain `"TODO"`.
  - Represents results as a **two-level tree**: `file -> TODO entries`.
  - Implements `TreeDataProvider` so VS Code can render the tree.

You can safely start reading from `src/extension.ts`, then dive into
`src/todoTreeDataProvider.ts` when you want to understand how scanning works.

---

### How the extension works (high level)

1. **Activation**
   - VS Code reads `package.json` and sees:
     - A view contribution with id `todoExplorerView`.
     - A command contribution `todoExplorer.refresh`.
   - The extension is activated when:
     - You **open the "TODO Explorer" view** in the Explorer pane, or
     - You **run the "TODO Explorer: Refresh" command** from the Command Palette.

2. **Activation code (`src/extension.ts`)**
   - Creates a single instance of `TodoTreeDataProvider`.
   - Registers a tree view with id `todoExplorerView`.
   - Registers the `todoExplorer.refresh` command to call `provider.refresh()`.
   - Subscribes to `onDidSaveTextDocument` to auto-refresh when you save files.
   - Immediately calls `refresh()` once so the view shows data right away.

3. **Scanning and building the tree (`src/todoTreeDataProvider.ts`)**
   - `scanWorkspaceForTodos()`:
     - Finds workspace files matching a **limited set of extensions**:
       - `ts, tsx, js, jsx, py, java, cs, go, rs, cpp, c, h, hpp, md, txt`
     - Skips large / generated folders:
       - `node_modules`, `.git`, `dist`, `build`, `out`, `.vscode`, `.idea`
     - For each file, reads all lines and checks:
       - Does this line **contain `"TODO"`** (simple substring match)?
       - If yes, it records:
         - the file URI,
         - the line number,
         - the full line text.
     - Groups results per file and sorts files alphabetically for a stable tree.
   - The tree model:
     - **File node**: Represents a single file containing TODOs.
     - **TODO node**: Represents one TODO line in that file.

4. **Rendering in VS Code**
   - `TodoTreeDataProvider` implements:
     - `getChildren(element?)`:
       - No `element` → return top-level **file nodes**.
       - File node → return its **TODO child nodes**.
     - `getTreeItem(element)`:
       - Wraps our internal node in a `TodoTreeItem` with:
         - Label, description, icon and collapsible state.
         - A `command` on TODO nodes to **open the file at the TODO line**.

---

### Running the extension locally

1. **Install dependencies**

   In the root of this project (where `package.json` lives), run:

   ```bash
   npm install
   ```

2. **Open in VS Code**

   - Open this folder in VS Code.
   - VS Code should detect it as an extension project.

3. **Launch the extension**

   - Press **F5** or run the **"Run Extension"** launch configuration.
   - This opens a new **Extension Development Host** window.

4. **Use the TODO Explorer**

   - In the Extension Development Host:
     - Open the **Explorer** view.
     - Look for a new view called **"TODO Explorer"**.
   - You can:
     - Click the **refresh** button on the view title or run
       **"TODO Explorer: Refresh"** from the Command Palette.
     - Click on any TODO entry to **jump to that line** in the file.

---

### Ideas for simple extensions / exercises

Here are a few small, incremental ideas you can add on top of this:

- **Support `FIXME` or custom tags**
  - Change the line filter to look for both `"TODO"` and `"FIXME"`.
  - Or make it configurable via `package.json` contribution to `configuration`.
- **Show the TODO text only (without the whole line)**
  - Use a small regex to extract the part after `TODO:` and use that as the label.
- **Add a status bar count**
  - After each scan, show `"NN TODOs found"` in the status bar.
- **Configuration options**
  - Make the list of scanned file extensions configurable.
  - Allow ignoring certain folders or patterns.

Each of these is a good next step if you want to learn more about the VS Code API
without making the code too complex.


