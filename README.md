# WineWood

A local AI creation studio for images and music. Write a prompt in your own words, an agent refines it, you check it, and a model on your computer makes the result.

Built with [Tauri 2](https://tauri.app), React and TypeScript.

> **Status:** the interface is complete and runs on a demo engine. No AI models are connected yet, so every image and song is a sample drawn or synthesized in code.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer. The desktop app also needs [Rust and the Tauri prerequisites](https://tauri.app/start/prerequisites/).

**On Windows, the easy way:** install Node.js, then double-click `Run WineWood.bat`. The first run downloads what it needs, and after that it opens straight in your browser.

Or run it from a terminal:

```bash
npm install
```

In a browser, at http://localhost:1420:

```bash
npm run dev
```

As a desktop app:

```bash
npm run tauri dev
```

To make an installer for the system you are on:

```bash
npm run tauri build
```

## Where things are

| Path | What it holds |
|---|---|
| `src/lib/engine.ts` | The only place the interface talks to AI. Replace `demoEngine` here to connect real models |
| `src/lib/agents.ts` | The 15 image agents and 14 song agents |
| `src/lib/models.ts` | The models, their memory needs, and which jobs each one can do |
| `src/store.tsx` | App state, history and the generate flow |
| `src/components`, `src/pages` | The screens |
| `src/styles.css` | Light and dark themes. All colors are at the top |
| `src-tauri` | The desktop shell, with the graphics card check |
| `docs` | Project definition and workflow charts |

## Not done yet

- Connecting the models, and downloading them from the Models page
- Reading attached documents (RAG) and photos. Files can be attached, but the demo engine ignores them, and "Generate again" does not keep them
- Storing API keys. The key field does not save or send anything
