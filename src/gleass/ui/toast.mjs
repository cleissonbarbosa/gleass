import "@ui-sdk/web/toast"
import { toast } from "@ui-sdk/web"
import { useToaster } from "../glass_core.mjs"

// Connect the page queue only in apps that include a toast region.
if (typeof document !== "undefined") useToaster(toast)

export const tag = () => "ui-toast-region"
