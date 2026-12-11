// What the tests need that Gleam cannot make: a browser File (Node has the class).
export function make_file(name, type, size) {
  return new File([new Uint8Array(size)], name, { type })
}
