import tailwindcss from "@tailwindcss/vite"
import gleam from "vite-gleam"

// Run from this folder: vite-gleam reads ./gleam.toml and runs `gleam build` here.
export default {
  plugins: [gleam(), tailwindcss()],
  server: { port: 5199, strictPort: true },
}
