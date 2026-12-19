# Changes

## Unreleased

- Every `class` call appends to classes already set on the builder. If a
  later call used to replace earlier classes, pass only the classes you want
  to keep. A select uses `w-64` only when you give it no width.
- `attributes` adds Lustre attributes without changing the arguments of
  `view`. Each module documents the element that gets them. Use
  `select.required(True)` to require a choice in a form.
- For `select`, `tabs` and `date_reel`, `value(None)` means no value. To
  start a date reel at the current time or at `default_value`, omit the
  `value` call. A tab list with panels still takes a string and defaults to
  the first enabled tab, including when the given value is missing or
  disabled. When all tabs are disabled, none is selected.
- `tabs` and `tab_panels` keep only the first tab for each distinct value.
