# Project Mayflower — Web Client (Frontend Skeleton)

Ensure gitignore contains:

node_modules/
dist/
.env
.env.local


A web app for reviewing Catan games: upload a recorded game, step through it move by move, and see each player's chance of winning.

---

## Prerequisites

Ensure you have the following installed on your machine:
* **Node.js (see installation guide below)**: v18.0.0 or later (LTS recommended)
* **npm**: v9.0.0 or later (bundled with Node.js)
* **Web Browser**: Desktop Chromium-based browser (Chrome, Edge, Brave)

---

## Getting Started Locally

### 1. Clone & Navigate to the Web Workspace
If you haven't already cloned the repository, clone it and change directory into `web/`:
```bash
git clone [https://github.com/](https://github.com/)<your-org>/<your-repo>.git
cd "Project Mayflower CS Capstone/web"
```

### 2. Install Dependencies
Install the required packages, including Tailwind CSS, Lucide React, and TypeScript tooling:
```bash
npm install
```
*(Note: If npm reports moderate vulnerabilities related to AST parsers in `typescript-eslint`, do **not** run `npm audit fix --force`, as it will downgrade configuration packages and break flat ESLint configs.)*

### 3. Run the Development Server
Start the local Vite development server with Hot Module Replacement (HMR):
```bash
npm run dev
```

Once the terminal outputs:
```text
  VITE v...  ready in ... ms

  ➜  Local:   http://localhost:5173/
```
Open **`http://localhost:5173/`** in your browser.

### 4. Run the API (for uploads)
Uploaded recordings are read by the engine through the Mayflower API (the `api` repo, next to this one). In another terminal:
```bash
cd ../api
uv run uvicorn --factory mayflower_api.main:create_app --port 8000
```
The dev server forwards `/api/...` to `http://127.0.0.1:8000` (see `vite.config.ts`; override with `MAYFLOWER_API=http://host:port npm run dev`).
Without the API, the sample match still works but uploads fail with "Could not reach the Mayflower API".

How an upload flows: `HomeView` does a quick check (`src/api/precheck.ts`) and posts the file → the API queues it and answers at once →
`useMatch` (`src/api/useMatch.ts`) polls the match, fetches the frames once the replay is done, and keeps polling until the opening review
is finished → `src/adapters/engineMatch.ts` turns the API's data into what `BoardView` draws. The match id goes in the URL
(`?match=<id>`), so reloading the page reopens it; saved matches are listed on the home page.

---

## Features & Interactive Controls

Uploaded matches come from the API. The sample match (`src/fixtures/`) still works without it.

* **Home:** upload a game file (Full analysis or Replay only), reopen your saved games, or open the sample game.
* **Game:** one page for everything about a game.
  * The board at every move: settlements, cities, roads, numbers, harbors and the robber.
  * Win chances (Full analysis): a bar beside the board splits 100% between the players for the current move,
    and a graph above the timeline shows them across the whole game. Click the graph to jump to a move.
  * Your opening (Full analysis): each setup settlement graded (*Best*, *Good*, *Inaccuracy*, *Mistake*, *Blunder*).
    On the move it was placed, the ranked options are ringed on the board, with your pick marked.

### Keyboard Shortcuts (Board View)
| Key | Action |
| --- | --- |
| `◀` (Left Arrow) | Step backward one turn |
| `▶` (Right Arrow) | Step forward one turn |
| `Space` | Toggle replay autoplay |

---

## Verification & Linting

Before pushing changes or submitting Pull Requests, run the type checker and linter:
```bash
# Type check and lint
npm run lint

# Build production bundle
npm run build
```

---

## ⚠️ Troubleshooting

* **`ERR_CONNECTION_REFUSED` on port 5173:**  
  Make sure `npm run dev` is running in your terminal. If port 5173 is already in use by another service, Vite will automatically increment the port (e.g., to `http://localhost:5174/`); check the terminal output for the active URL.
* **TypeScript cannot find module or type declarations:**  
  If moving or adding components results in `ts(2307)` or `ts(2322)` caching errors in VS Code, open the Command Palette (`Ctrl + Shift + P`) and execute **`TypeScript: Restart TS Server`**.

---

### Automated Testing with Vitest

This project uses [Vitest](https://vitest.dev/) for unit, component, and coordinate geometry tests.

#### Running Tests Locally

* **Single Run (CI Mode):** Run all tests once and exit (used in automated GitHub Actions pipelines):
  ```bash
  npm test
  ```
  *(Equivalently: `npx vitest run`)*

* **Watch Mode (Interactive Development):** Re-run tests automatically on file save:
  ```bash
  npx vitest
  ```

* **Test Coverage:** Generate test coverage reports:
  ```bash
  npx vitest run --coverage
  ```

#### Writing Tests
Place test files alongside source files using the `*.test.ts` or `*.test.tsx` naming convention (e.g., `src/utils/coordinates.test.ts`). Every new utility function or state reducer should include corresponding assertions to satisfy the team's Definition of Done before merging pull requests[cite: 3].

---

### Node.js Installation & Environment Setup

This project requires **Node.js v18.0.0 or higher** and **npm v9.0.0 or higher**.

---

#### 1. Check if Node.js & npm are Installed
Open your terminal (PowerShell, Command Prompt, or macOS/Linux Terminal) and run:

```bash
node -v
npm -v
```

* **If installed:** You will see version strings (e.g., `v20.11.0` and `10.2.4`). Ensure the Node version is **v18.0.0 or higher**.
* **If not installed:** The terminal will return `'node' is not recognized` (Windows) or `command not found: node` (macOS/Linux). Proceed to the installation steps below.

---

#### 2. Install Node.js (LTS Version)

Choose the installation method suited for your environment:

##### Option A: Official Installer (Recommended for Beginners)
1. Go to the official download page: [nodejs.org](https://nodejs.org/).
2. Download the **LTS (Long Term Support)** installer:
   * **Windows:** Run the `.msi` installer. Accept the license agreement and proceed with default options (ensure **"Add to PATH"** is selected).
   * **macOS:** Run the `.pkg` installer and follow the standard installation prompts.
3. **Restart your terminal** or VS Code so the new system PATH variables take effect.

##### Option B: Package Manager (CLI)
* **macOS (via Homebrew):**
  ```bash
  brew install node
  ```
* **Windows (via winget in PowerShell/CMD):**
  ```powershell
  winget install OpenJS.NodeJS.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
