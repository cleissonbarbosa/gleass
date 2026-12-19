import "./src/app.css"
import { main } from "./src/gallery.gleam"
import { main as modelChecks } from "./src/model_checks.gleam"

if (new URLSearchParams(location.search).has("model-checks")) modelChecks()
else main()
