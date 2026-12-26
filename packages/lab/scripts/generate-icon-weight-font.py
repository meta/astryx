#!/usr/bin/env python3
# Copyright (c) Meta Platforms, Inc. and affiliates.
"""
Prints the base64 WOFF2 font in src/IconNext/cssWeight.tsx.

The font has one glyph, "0". Its advance width equals the font weight, in
thousandths of an em, so CSS reads the weight as a length: 1ch = weight / 1000
em. The glyph is a one-unit triangle, because browsers reject a font whose
glyphs are all empty.

Usage: pip install fonttools brotli && python3 scripts/generate-icon-weight-font.py
"""

import base64
import io

from fontTools.designspaceLib import (
    AxisDescriptor,
    DesignSpaceDocument,
    SourceDescriptor,
)
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib import build

MIN_WEIGHT = 1
MAX_WEIGHT = 1000
# Keep the names: WebKitGTK 2.52 rejects this font as WOFF2 without them.
FAMILY = "Astryx Icon Weight"


def master(weight: int) -> TTFont:
    pen = TTGlyphPen(None)
    pen.moveTo((0, 0))
    pen.lineTo((0, 1))
    pen.lineTo((1, 0))
    pen.closePath()
    glyph = pen.glyph()
    font = FontBuilder(1000)
    font.setupGlyphOrder([".notdef", "zero"])
    font.setupCharacterMap({ord("0"): "zero"})
    font.setupGlyf({".notdef": TTGlyphPen(None).glyph(), "zero": glyph})
    font.setupHorizontalMetrics({".notdef": (0, 0), "zero": (weight, 0)})
    font.setupHorizontalHeader(ascent=800, descent=-200)
    font.setupNameTable({"familyName": FAMILY, "styleName": "Regular"})
    font.setupOS2()
    font.setupPost(keepGlyphNames=False)
    font.font["head"].created = font.font["head"].modified = 0
    font.font.recalcTimestamp = False
    return font.font


space = DesignSpaceDocument()
space.addAxis(
    AxisDescriptor(
        tag="wght",
        name="W",
        minimum=MIN_WEIGHT,
        default=MIN_WEIGHT,
        maximum=MAX_WEIGHT,
    )
)
for weight in (MIN_WEIGHT, MAX_WEIGHT):
    space.addSource(SourceDescriptor(font=master(weight), location={"W": weight}))

font, _, _ = build(space)
if "STAT" in font:
    del font["STAT"]
font.recalcTimestamp = False
font.flavor = "woff2"
out = io.BytesIO()
font.save(out)
print(base64.b64encode(out.getvalue()).decode())
