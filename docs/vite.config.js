import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import gleam from "vite-gleam"

// Run from this folder: vite-gleam reads ./gleam.toml and runs `gleam build` here.
//
// The site's content (src/gleass_docs/generated.gleam) is written by
// scripts/build-docs.mjs: before anything is built, and again in dev when a demo,
// a guide or the kit's own source changes.
//
// GitHub Pages serves the site under /<repository>/: DOCS_BASE says where, "/gleass/"
// unless told otherwise.

const generator = fileURLToPath(new URL("../scripts/build-docs.mjs", import.meta.url))
const watched = ["src/gleass_docs/demo/", "guides/", "../src/gleass/", "../src/gleass.gleam"].map((path) =>
  fileURLToPath(new URL(path, import.meta.url)),
)

function generate() {
  execFileSync("node", [generator], { stdio: "inherit" })
}

function content() {
  let timer
  return {
    name: "gleass-docs-content",
    config() {
      generate()
    },
    configureServer(server) {
      server.watcher.add(watched)
      server.watcher.on("change", (file) => {
        if (!watched.some((path) => file.startsWith(path))) return
        clearTimeout(timer)
        timer = setTimeout(() => {
          try {
            generate()
          } catch (error) {
            server.config.logger.error(String(error))
          }
        }, 100)
      })
    },
  }
}

export default {
  base: process.env.DOCS_BASE ?? "/gleass/",
  plugins: [content(), gleam(), tailwindcss()],
  server: { port: 5299, strictPort: true },
}
