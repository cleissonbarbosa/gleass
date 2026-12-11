//// Fine-tuning of the glass (GlassOptics in the original kit): tint colour,
//// lines at the rim, frost, bend, light and shadow.
////
//// A list of optics, later ones over earlier ones, as `{ ...a, ...b }` was:
////
//// ```gleam
//// glass.layer()
//// |> glass.optics([optics.BorderAlpha(0.2), optics.Saturation(1.5)])
//// ```
////
//// `Dark` optics apply to dark glass (on a dark page) and merge with each
//// other the same way.

import gleam/float
import gleam/json.{type Json}
import gleam/list

pub type Optic {
  /// Tint colour, any CSS colour. Default: white on a light page, black on a
  /// dark one.
  TintColor(String)
  /// A line just inside the rim: its colour, opacity (0–1, default 0: none)
  /// and width in px (default 1).
  BorderColor(String)
  BorderAlpha(Float)
  BorderWidth(Float)
  /// An outline on the very edge of clear glass, outside that line: its colour
  /// (default black), opacity (0–1, default 0: none) and width in px
  /// (default 1).
  OutlineColor(String)
  OutlineAlpha(Float)
  OutlineWidth(Float)
  /// With `blur`: how much of the frost shows over the sharp bend (0–1,
  /// default 1).
  FrostMix(Float)
  /// With `blur`: × the frost at the rim, where the glass bends (default 1).
  FrostEdge(Float)
  /// Saturation of what shows through the glass (default 1; 1.5 = more vivid,
  /// 0 = grey).
  Saturation(Float)
  /// Without frost: blur of the clear glass in its middle, in mip levels
  /// (default 0.35).
  ClearBlur(Float)
  /// Without frost: blur of the clear glass at its rim (default 2.2).
  ClearBlurEdge(Float)
  /// The bend at the rim, × the kit's own (default 1).
  Refraction(Float)
  /// How the rim bends (default `Edge`).
  BendMode(BendMode)
  /// × how far in from the rim the bend reaches (default 1).
  BendDepth(Float)
  /// How sharply the bend falls off from the rim inwards, an exponent
  /// (default 1.6; higher = tighter to the rim).
  BendCurve(Float)
  /// Colour split at the rim (default 0.12).
  Dispersion(Float)
  /// Magnification of the middle (default 0).
  Magnify(Float)
  /// With `BendMode(Bezel)`: how many times larger the glass shows what is
  /// behind it (default 1).
  Zoom(Float)
  /// With `BendMode(Bezel)`: the light on the rim, 0–1 (default 0).
  RimShine(Float)
  /// Light on the glass, all of it (default 1).
  Light(Float)
  /// × the rim light (default 1).
  Rim(Float)
  /// × the rim light's line thickness (default 1).
  RimWidth(Float)
  /// × the width of the bevel that shades the rim (default 1).
  Bevel(Float)
  /// × the fresnel glow (default 1).
  Fresnel(Float)
  /// × the inner shading (default 1).
  Inner(Float)
  /// × the top reflection (default 1).
  Reflection(Float)
  /// × the warm caustic (default 1).
  Caustic(Float)
  /// Clear glass: × what the rim mirrors of the page around it (default 1,
  /// 0 = nothing).
  Mirror(Float)
  /// The rim light leans towards the cursor (default `True`).
  CursorLight(Bool)
  /// The drop shadow: × its strength (default 1).
  Shadow(Float)
  /// × the drop shadow's softness (default 1).
  ShadowSoftness(Float)
  /// × the drop shadow's offset (default 1).
  ShadowOffset(Float)
  /// `True`: the drop shadow begins right at the glass's edge, as a card's
  /// does.
  ShadowFlush(Bool)
  /// Dark glass (on a dark page): its own tint, tint colour and rim lines.
  Dark(List(DarkOptic))
}

/// `Edge` (default): along the rim, as deep as the bevel. `Radial`: towards
/// the centre, the SVG card's rim. `Bezel`: straight in from the rim, as light
/// bends through a rounded bezel.
pub type BendMode {
  Edge
  Radial
  Bezel
}

/// What dark glass has of its own; unset values follow the rest.
pub type DarkOptic {
  /// Its tint cover, in place of the glass's `tint`.
  DarkTint(Float)
  /// Its tint colour, in place of black (`TintColor` still wins).
  DarkTintColor(String)
  DarkBorderColor(String)
  DarkBorderAlpha(Float)
  DarkOutlineColor(String)
  DarkOutlineAlpha(Float)
}

/// The optics as GlassOptics' JSON, `""` for none.
pub fn to_json(optics: List(Optic)) -> String {
  case optics {
    [] -> ""
    _ -> {
      let #(fields, dark) =
        list.fold(optics, #([], []), fn(acc, optic) {
          case optic {
            Dark(more) -> #(
              acc.0,
              list.fold(more, acc.1, fn(dark, d) {
                let #(key, value) = dark_field(d)
                put(dark, key, value)
              }),
            )
            _ -> {
              let #(key, value) = field(optic)
              #(put(acc.0, key, value), acc.1)
            }
          }
        })
      let fields = case dark {
        [] -> fields
        _ -> put(fields, "dark", json.object(dark))
      }
      json.object(fields) |> json.to_string
    }
  }
}

/// The last line colour the optics set, for glass that gives dark glass lines
/// of its own unless yours are set (Card, Dialog).
pub fn border_color(optics: List(Optic)) -> Result(String, Nil) {
  list.fold(optics, Error(Nil), fn(found, optic) {
    case optic {
      BorderColor(v) -> Ok(v)
      _ -> found
    }
  })
}

/// The last line opacity the optics set.
pub fn border_alpha(optics: List(Optic)) -> Result(Float, Nil) {
  list.fold(optics, Error(Nil), fn(found, optic) {
    case optic {
      BorderAlpha(v) -> Ok(v)
      _ -> found
    }
  })
}

/// The last outline colour the optics set.
pub fn outline_color(optics: List(Optic)) -> Result(String, Nil) {
  list.fold(optics, Error(Nil), fn(found, optic) {
    case optic {
      OutlineColor(v) -> Ok(v)
      _ -> found
    }
  })
}

/// The last outline opacity the optics set.
pub fn outline_alpha(optics: List(Optic)) -> Result(Float, Nil) {
  list.fold(optics, Error(Nil), fn(found, optic) {
    case optic {
      OutlineAlpha(v) -> Ok(v)
      _ -> found
    }
  })
}

/// A key's first place, its last value: `{ ...a, ...b }`.
fn put(
  fields: List(#(String, Json)),
  key: String,
  value: Json,
) -> List(#(String, Json)) {
  case list.key_find(fields, key) {
    Ok(_) -> list.key_set(fields, key, value)
    Error(_) -> list.append(fields, [#(key, value)])
  }
}

fn number(v: Float) -> Json {
  // (Whole numbers as integers: `1`, not `1.0`.)
  case float.floor(v) == v {
    True -> json.int(float.truncate(v))
    False -> json.float(v)
  }
}

fn field(optic: Optic) -> #(String, Json) {
  case optic {
    TintColor(v) -> #("tintColor", json.string(v))
    BorderColor(v) -> #("borderColor", json.string(v))
    BorderAlpha(v) -> #("borderAlpha", number(v))
    BorderWidth(v) -> #("borderWidth", number(v))
    OutlineColor(v) -> #("outlineColor", json.string(v))
    OutlineAlpha(v) -> #("outlineAlpha", number(v))
    OutlineWidth(v) -> #("outlineWidth", number(v))
    FrostMix(v) -> #("frostMix", number(v))
    FrostEdge(v) -> #("frostEdge", number(v))
    Saturation(v) -> #("saturation", number(v))
    ClearBlur(v) -> #("clearBlur", number(v))
    ClearBlurEdge(v) -> #("clearBlurEdge", number(v))
    Refraction(v) -> #("refraction", number(v))
    BendMode(Edge) -> #("bendMode", json.string("edge"))
    BendMode(Radial) -> #("bendMode", json.string("radial"))
    BendMode(Bezel) -> #("bendMode", json.string("bezel"))
    BendDepth(v) -> #("bendDepth", number(v))
    BendCurve(v) -> #("bendCurve", number(v))
    Dispersion(v) -> #("dispersion", number(v))
    Magnify(v) -> #("magnify", number(v))
    Zoom(v) -> #("zoom", number(v))
    RimShine(v) -> #("rimShine", number(v))
    Light(v) -> #("light", number(v))
    Rim(v) -> #("rim", number(v))
    RimWidth(v) -> #("rimWidth", number(v))
    Bevel(v) -> #("bevel", number(v))
    Fresnel(v) -> #("fresnel", number(v))
    Inner(v) -> #("inner", number(v))
    Reflection(v) -> #("reflection", number(v))
    Caustic(v) -> #("caustic", number(v))
    Mirror(v) -> #("mirror", number(v))
    CursorLight(v) -> #("cursorLight", json.bool(v))
    Shadow(v) -> #("shadow", number(v))
    ShadowSoftness(v) -> #("shadowSoftness", number(v))
    ShadowOffset(v) -> #("shadowOffset", number(v))
    ShadowFlush(v) -> #("shadowFlush", json.bool(v))
    // (Handled by `to_json`.)
    Dark(_) -> #("dark", json.null())
  }
}

fn dark_field(optic: DarkOptic) -> #(String, Json) {
  case optic {
    DarkTint(v) -> #("tint", number(v))
    DarkTintColor(v) -> #("tintColor", json.string(v))
    DarkBorderColor(v) -> #("borderColor", json.string(v))
    DarkBorderAlpha(v) -> #("borderAlpha", number(v))
    DarkOutlineColor(v) -> #("outlineColor", json.string(v))
    DarkOutlineAlpha(v) -> #("outlineAlpha", number(v))
  }
}
