import assert from "node:assert/strict"
import { test } from "node:test"
import { toast } from "@ui-sdk/web"
import * as ffi from "../src/gleass/ffi.mjs"
import { check_setup, registered_with } from "../src/gleass/setup.mjs"

test("server calls do not start a sweep or touch the shared toast queue", (t) => {
  const dismiss = t.mock.method(toast, "dismiss", () => assert.fail("global dismissal"))
  const turn = () => assert.fail("sweep callback")
  ffi.register()
  ffi.register()
  ffi.begin_sweep("test", "#app", "top", "", "{}")
  ffi.warm_sweep("#app", "top")
  ffi.land_sweep("test", turn)
  ffi.let_go_sweep("test")
  assert.equal(ffi.show_toast("plain", "hello", "", "", -1, "", turn, "", turn, true, {}), "")
  ffi.dismiss_toast("")
  assert.equal(dismiss.mock.callCount(), 0)
})

test("missing registration and version drift each warn once in the browser", async (t) => {
  const warnings = []
  t.mock.method(console, "warn", message => warnings.push(message))
  check_setup()
  assert.deepEqual(warnings, [])
  globalThis.document = {}
  t.after(() => { delete globalThis.document })
  check_setup()
  check_setup()
  await Promise.resolve()
  registered_with("0.1.0-beta.13", "0.1.0-beta.14")
  registered_with("0.1.0-beta.13", "0.1.0-beta.14")
  assert.equal(warnings.length, 2)
  assert.match(warnings[0], /gleass\.register/)
  assert.match(warnings[1], /core 0\.1\.0-beta\.14/)
})

test("a view constructed immediately before registration stays quiet", async (t) => {
  const client = await import("../src/gleass/setup.mjs?early")
  const warn = t.mock.method(console, "warn", () => {})
  globalThis.document = {}
  t.after(() => { delete globalThis.document })
  client.check_setup()
  client.registered_with("0.1.0-beta.13", "0.1.0-beta.13")
  await Promise.resolve()
  assert.equal(warn.mock.callCount(), 0)
})
