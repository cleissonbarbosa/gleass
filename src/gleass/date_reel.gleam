//// A date and time picker of wheels that turn through one band across them.
////
//// ```text
////   Sep   24   2026    8   55   AM
//// ( Oct   25   2027    9   00   PM )   ← the band: one quiet fill across every reel
////   Nov   26   2028   10   05
//// ```
////
//// ```gleam
//// date_reel.new()
//// |> date_reel.label("Send at")
//// |> date_reel.default_value("2026-12-10T09:00")
//// |> date_reel.on_change(UserPickedTime)
//// |> date_reel.view
//// ```
////
//// Every reel is a segment of UI SDK's Date Input (Time Input with `Time`):
//// the segment's own input lies over its reel, so the keyboard, typing, the
//// form, the field it is in and the ARIA (a group of spinbuttons) are UI
//// SDK's, and the reels are drawn over them. The value is UI SDK's: an ISO
//// string (`"2026-12-10T09:00"`, `"2026-12-10"` or `"09:00"`), and
//// `on_change` runs once a reel has come to rest, and on every change from
//// the keyboard. Flick a reel and it glides on and lands on an entry; drag it
//// past its first or last entry and it stretches and comes back; a tap above
//// or below the band turns that entry in; the wheel turns it too. The month,
//// the day, the hour and the minute go round; the year and AM/PM end.
////
//// UI SDK treats a malformed ISO value as empty and ignores invalid bounds
//// when checking a date. The year reel reads the first four characters of
//// each bound, so pass a complete ISO date even when setting only the year.
////
//// The band is not glass: a flat fill, no engine, no picture of the page.

import gleam/dynamic/decode
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleass/glass
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// Which reels: the date and the time, the date alone, or the time alone.
pub type Mode {
  DateTime
  Date
  Time
}

/// The clock used by the hour reel.
pub type HourCycle {
  H12
  H24
}

/// The spacing of the minute reel, in minutes.
pub type MinuteStep {
  Every1
  Every5
  Every10
  Every15
  Every30
}

pub opaque type DateReel(msg) {
  DateReel(
    mode: Mode,
    value: Option(Option(String)),
    default_value: Option(String),
    on_change: Option(fn(Option(String)) -> msg),
    min: String,
    max: String,
    hour_cycle: Option(HourCycle),
    locale: String,
    unavailable: List(Unavailable),
    minute_step: MinuteStep,
    intro: Bool,
    disabled: Bool,
    read_only: Bool,
    required: Bool,
    name: String,
    form: String,
    label: String,
    labelled_by: String,
    attributes: List(Attribute(msg)),
    class: String,
  )
}

/// A picker of the date and the time, starting at now.
pub fn new() -> DateReel(msg) {
  DateReel(
    mode: DateTime,
    value: None,
    default_value: None,
    on_change: None,
    min: "",
    max: "",
    hour_cycle: None,
    locale: "",
    unavailable: [],
    minute_step: Every1,
    intro: True,
    disabled: False,
    read_only: False,
    required: False,
    name: "",
    form: "",
    label: "",
    labelled_by: "",
    attributes: [],
    class: "",
  )
}

pub fn mode(reel: DateReel(msg), mode: Mode) -> DateReel(msg) {
  DateReel(..reel, mode:)
}

/// The value, set from outside: the reels turn to it whenever it changes.
/// `None` clears the value. Omit this setter to let the picker start at
/// `default_value` or the current date and time.
pub fn value(reel: DateReel(msg), value: Option(String)) -> DateReel(msg) {
  DateReel(..reel, value: Some(value))
}

/// The value it starts with (and goes back to when its form resets). Left
/// out, the reels start at now.
pub fn default_value(reel: DateReel(msg), value: String) -> DateReel(msg) {
  DateReel(..reel, default_value: Some(value))
}

/// Runs once a reel has come to rest on a new entry, and on every change
/// from the keyboard, with the ISO value (`None` while a part is empty).
pub fn on_change(
  reel: DateReel(msg),
  handler: fn(Option(String)) -> msg,
) -> DateReel(msg) {
  DateReel(..reel, on_change: Some(handler))
}

/// The earliest value (ISO). Also where the year reel begins (default: 100
/// years back).
pub fn min(reel: DateReel(msg), min: String) -> DateReel(msg) {
  DateReel(..reel, min:)
}

/// The latest value (ISO). Also where the year reel ends (default: 20 years
/// ahead).
pub fn max(reel: DateReel(msg), max: String) -> DateReel(msg) {
  DateReel(..reel, max:)
}

/// Choose `H12` or `H24`. By default the locale chooses the clock.
pub fn clock(reel: DateReel(msg), cycle: HourCycle) -> DateReel(msg) {
  DateReel(..reel, hour_cycle: Some(cycle))
}

/// The integer form of `clock`. Values other than 12 or 24 leave it unchanged.
pub fn hour_cycle(reel: DateReel(msg), hours: Int) -> DateReel(msg) {
  case hours {
    12 -> clock(reel, H12)
    24 -> clock(reel, H24)
    _ -> reel
  }
}

/// The language for the reels' order, month names and AM/PM. Defaults to the
/// page's (`<html lang>`), followed as it changes.
pub fn locale(reel: DateReel(msg), locale: String) -> DateReel(msg) {
  DateReel(..reel, locale:)
}

/// Dates that can't be chosen (ISO dates). Date modes only.
pub fn unavailable(reel: DateReel(msg), dates: List(String)) -> DateReel(msg) {
  DateReel(..reel, unavailable: list.map(dates, On))
}

/// Dates that can't be chosen, as `unavailable_when` names them. Dates are
/// ISO dates (`"2026-10-08"`).
pub type Unavailable {
  /// One date.
  On(date: String)
  /// From one date to another, both included.
  Between(from: String, to: String)
  /// Every one of these weekdays: 0 is Sunday, 6 Saturday.
  Weekdays(days: List(Int))
  /// Every date before this one (not itself).
  Before(date: String)
  /// Every date after this one (not itself).
  After(date: String)
}

/// Dates that can't be chosen: dates, ranges, weekdays, or before and after
/// a date. Date modes only. A date the reels land on that is one of them is
/// invalid, as one out of `min` and `max` is.
///
/// ```gleam
/// date_reel.unavailable_when(reel, [
///   date_reel.Weekdays([0, 6]),
///   date_reel.Between("2026-12-24", "2026-12-26"),
/// ])
/// ```
pub fn unavailable_when(
  reel: DateReel(msg),
  dates: List(Unavailable),
) -> DateReel(msg) {
  DateReel(..reel, unavailable: dates)
}

fn matcher(date: Unavailable) -> json.Json {
  case date {
    On(date) -> json.string(date)
    Between(from:, to:) ->
      json.object([#("from", json.string(from)), #("to", json.string(to))])
    Weekdays(days) -> json.object([#("weekday", json.array(days, json.int))])
    Before(date) -> json.object([#("before", json.string(date))])
    After(date) -> json.object([#("after", json.string(date))])
  }
}

/// Choose the spacing of the minute reel. Defaults to `Every1`.
pub fn minutes(reel: DateReel(msg), step: MinuteStep) -> DateReel(msg) {
  DateReel(..reel, minute_step: step)
}

/// The integer form of `minutes`. Values outside 1, 5, 10, 15 and 30 leave
/// the spacing unchanged.
pub fn minute_step(reel: DateReel(msg), step: Int) -> DateReel(msg) {
  case step {
    1 -> minutes(reel, Every1)
    5 -> minutes(reel, Every5)
    10 -> minutes(reel, Every10)
    15 -> minutes(reel, Every15)
    30 -> minutes(reel, Every30)
    _ -> reel
  }
}

/// The reels turn in, one after another, the first time the picker is seen
/// (default `True`).
pub fn intro(reel: DateReel(msg), intro: Bool) -> DateReel(msg) {
  DateReel(..reel, intro:)
}

pub fn disabled(reel: DateReel(msg), disabled: Bool) -> DateReel(msg) {
  DateReel(..reel, disabled:)
}

pub fn read_only(reel: DateReel(msg), read_only: Bool) -> DateReel(msg) {
  DateReel(..reel, read_only:)
}

pub fn required(reel: DateReel(msg), required: Bool) -> DateReel(msg) {
  DateReel(..reel, required:)
}

/// Submits the ISO value under this name.
pub fn name(reel: DateReel(msg), name: String) -> DateReel(msg) {
  DateReel(..reel, name:)
}

/// The id of the form it belongs to, when it isn't inside it.
pub fn form(reel: DateReel(msg), form: String) -> DateReel(msg) {
  DateReel(..reel, form:)
}

/// Its name for assistive technology.
pub fn label(reel: DateReel(msg), label: String) -> DateReel(msg) {
  DateReel(..reel, label:)
}

/// The id of what names it.
pub fn labelled_by(reel: DateReel(msg), id: String) -> DateReel(msg) {
  DateReel(..reel, labelled_by: id)
}

/// Classes for the picker (it is as wide as its reels by default).
/// Each call adds to the classes already given.
pub fn class(reel: DateReel(msg), class: String) -> DateReel(msg) {
  DateReel(..reel, class: glass.add_class(reel.class, class))
}

/// Adds attributes to the `ui-date-input` or `ui-time-input` that groups the
/// segments.
pub fn attributes(
  reel: DateReel(msg),
  attributes: List(Attribute(msg)),
) -> DateReel(msg) {
  DateReel(..reel, attributes: list.append(reel.attributes, attributes))
}

/// The picker.
pub fn view(reel: DateReel(msg)) -> Element(msg) {
  let tag = case reel.mode {
    Time -> "ui-time-input"
    _ -> ui_tag()
  }
  let root =
    list.flatten([
      [
        glass.marker("data-glass-date-reel"),
        attribute("data-mode", mode_name(reel.mode)),
        attribute("data-minute-step", case reel.minute_step {
          Every1 -> "1"
          Every5 -> "5"
          Every10 -> "10"
          Every15 -> "15"
          Every30 -> "30"
        }),
        attribute.class("relative inline-flex select-none " <> reel.class),
      ],
      case reel.intro {
        True -> []
        False -> [attribute("data-intro", "false")]
      },
      text("data-locale", reel.locale),
    ])
  html.div(root, [
    element.element(tag, input_attributes(reel), [
      // The band: one flat fill across every reel, behind the entry each one holds.
      html.div(
        [
          attribute.aria_hidden(True),
          attribute("data-reel-band", ""),
          attribute.class(band),
        ],
        [],
      ),
      // What UI SDK copies for each part of the date (and, as plain text,
      // for the text between them, which stays out of sight).
      element.unsafe_raw_html(
        "",
        "template",
        [],
        element.to_string(segment(tag <> "-segment")),
      ),
    ]),
  ])
}

fn input_attributes(reel: DateReel(msg)) -> List(Attribute(msg)) {
  list.flatten([
    [attribute.class("relative isolate flex")],
    case reel.mode {
      DateTime -> [attribute("granularity", "minute")]
      Date -> [attribute("granularity", "day")]
      Time -> []
    },
    case reel.value {
      // UI SDK treats an empty value as null. Its presence also tells the
      // reel bridge not to seed the picker with the current date and time.
      Some(value) -> [attribute("value", option.unwrap(value, ""))]
      None -> []
    },
    case reel.default_value {
      Some(value) -> [attribute("default-value", value)]
      None -> []
    },
    text("min", reel.min),
    text("max", reel.max),
    case reel.hour_cycle {
      Some(H12) -> [attribute("hour-cycle", "12")]
      Some(H24) -> [attribute("hour-cycle", "24")]
      None -> []
    },
    case reel.unavailable, reel.mode {
      [], _ | _, Time -> []
      dates, _ -> [
        attribute.property("unavailable", json.array(dates, matcher)),
      ]
    },
    flag("disabled", reel.disabled),
    flag("read-only", reel.read_only),
    flag("required", reel.required),
    text("name", reel.name),
    text("form", reel.form),
    text("aria-label", reel.label),
    text("aria-labelledby", reel.labelled_by),
    reel.attributes,
    case reel.on_change {
      Some(handler) -> [
        event.advanced("valuechange", {
          use value <- decode.subfield(
            ["detail", "value"],
            decode.optional(decode.string),
          )
          decode.success(event.handler(
            handler(value),
            prevent_default: option.is_some(reel.value),
            stop_propagation: False,
          ))
        }),
      ]
      None -> []
    },
  ])
}

fn text(name: String, value: String) -> List(Attribute(msg)) {
  case value {
    "" -> []
    value -> [attribute(name, value)]
  }
}

fn flag(name: String, on: Bool) -> List(Attribute(msg)) {
  case on {
    True -> [attribute(name, "")]
    False -> []
  }
}

fn mode_name(mode: Mode) -> String {
  case mode {
    DateTime -> "datetime"
    Date -> "date"
    Time -> "time"
  }
}

/// One reel, as UI SDK copies it: as wide as its widest entry, the drum of
/// faint rows under the band, what the band holds sharp over it, and UI
/// SDK's spinbutton over the whole reel, its text out of sight. (The
/// geometry is written by js/date-reel.ts, from DATE_REEL.)
fn segment(tag: String) -> Element(Nil) {
  let items =
    list.repeat(
      html.span([attribute("data-reel-item", ""), attribute.class(item)], []),
      11,
    )
  element.element(
    tag,
    [attribute("data-reel-column", ""), attribute.class(column)],
    [
      html.span(
        [
          attribute.aria_hidden(True),
          attribute("data-reel-size", ""),
          attribute.class(size),
        ],
        [],
      ),
      html.span(
        [
          attribute.aria_hidden(True),
          attribute("data-reel-drum", ""),
          attribute.class(drum),
        ],
        items,
      ),
      html.span(
        [
          attribute.aria_hidden(True),
          attribute("data-reel-drum", ""),
          attribute("data-reel-window", ""),
          attribute.class(window),
        ],
        items,
      ),
      // No on-screen keyboard: on a phone the reel is turned. A field focused
      // by a press is fully transparent (`data-pressed`): iOS would draw its
      // selection over the band all the while it turns.
      html.input([
        attribute("inputmode", "none"),
        attribute.class(field),
      ]),
    ],
  )
}

// THE LOOK --------------------------------------------------------------------
// (Each class string is one literal: Tailwind reads class names from the
// source as they are written.)

const band =
  "pointer-events-none absolute inset-x-0 z-[1] rounded-xl bg-black/[0.05] dark:bg-white/[0.1]"

const column =
  "relative cursor-grab touch-none px-2 text-lg tabular-nums in-data-dragging:cursor-grabbing in-data-disabled:cursor-default in-data-disabled:opacity-50"

const size = "invisible grid font-medium"

const item =
  "absolute inset-x-0 top-1/2 text-center whitespace-nowrap will-change-transform"

const drum =
  "pointer-events-none absolute inset-x-2 inset-y-0 z-0 text-neutral-500 in-data-reel-intro:opacity-0 dark:text-neutral-400"

const window =
  "pointer-events-none absolute inset-x-2 z-[2] overflow-hidden font-medium text-neutral-900 in-data-reel-intro:opacity-0 in-data-invalid:text-[#FF3B30] dark:text-white dark:in-data-invalid:text-[#FF453A]"

const field =
  "absolute inset-0 z-[3] size-full cursor-[inherit] appearance-none rounded-xl bg-transparent text-transparent caret-transparent outline-none! selection:bg-transparent data-pressed:opacity-0 focus-visible:not-data-pressed:ring-2 focus-visible:not-data-pressed:ring-[#3291FF]"

@external(javascript, "./ui/date_input.mjs", "tag")
fn ui_tag() -> String
