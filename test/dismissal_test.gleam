import gleass/dialog
import lustre/element

pub fn dialog_dismissal_test() {
  let d = dialog.new()
  assert element.to_string(dialog.view(d, [])) == "<ui-dialog></ui-dialog>"

  let form = d |> dialog.close_on_outside_press(False)
  assert element.to_string(dialog.view(form, []))
    == "<ui-dialog close-on-outside-press=\"false\"></ui-dialog>"

  let locked = d |> dialog.dismissible(False)
  assert element.to_string(dialog.view(locked, []))
    == "<ui-dialog dismissible=\"false\"></ui-dialog>"

  let alert = d |> dialog.alert |> dialog.close_on_outside_press(True)
  assert element.to_string(dialog.view(alert, []))
    == "<ui-alert-dialog></ui-alert-dialog>"
}
