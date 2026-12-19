import gleam/string
import gleass/action_button
import gleass/date_reel
import gleass/range_slider
import gleass/toast
import lustre/element

pub fn clock_and_spacing_stay_valid_test() {
  let html =
    date_reel.new()
    |> date_reel.clock(date_reel.H24)
    |> date_reel.minutes(date_reel.Every15)
    |> date_reel.hour_cycle(16)
    |> date_reel.minute_step(7)
    |> date_reel.view
    |> element.to_string
  assert string.contains(html, "hour-cycle=\"24\"")
  assert string.contains(html, "data-minute-step=\"15\"")
  assert {
      date_reel.new()
      |> date_reel.clock(date_reel.H12)
      |> date_reel.minutes(date_reel.Every30)
    }
    == {
      date_reel.new() |> date_reel.hour_cycle(12) |> date_reel.minute_step(30)
    }
}

pub fn step_and_range_are_normalized_together_test() {
  let html =
    range_slider.new("Volume")
    |> range_slider.min(80.0)
    |> range_slider.max(20.0)
    |> range_slider.step(-0.5)
    |> range_slider.view([])
    |> element.to_string
  assert string.contains(html, "min=\"20\"")
  assert string.contains(html, "max=\"80\"")
  assert string.contains(html, " step=\"1\"")
  assert string.contains(html, "large-step=\"6\"")
  assert range_slider.new("x") |> range_slider.step(0.0)
    == range_slider.new("x")
}

pub fn failure_and_retry_use_one_phase_test() {
  let button = action_button.new("Retry") |> action_button.error_label("Failed")
  let failed = button |> action_button.phase(action_button.Failed)
  assert failed == action_button.failed(button, True)
  assert failed == action_button.state(failed, action_button.Idle)
  let html = failed |> action_button.view([]) |> element.to_string
  assert string.contains(html, "role=\"status\">Failed</span>")
  assert !string.contains(html, "aria-disabled=\"true\"")
  let retry = failed |> action_button.phase(action_button.Running)
  assert retry == action_button.state(button, action_button.Pending)
  assert retry == action_button.failed(retry, True)
}

pub fn lifetime_matches_existing_toast_setters_test() {
  let item = toast.new("Saved")
  assert item == toast.lifetime(item, toast.Default)
  assert toast.persistent(item) == toast.lifetime(item, toast.Forever)
  assert toast.duration(item, 500) == toast.lifetime(item, toast.After(500))
  assert toast.duration(item, -2) == toast.lifetime(item, toast.After(0))
}
