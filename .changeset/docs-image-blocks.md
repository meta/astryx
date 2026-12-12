---
'@astryxdesign/cli': patch
---

[feat] Docs the CLI ships can show pictures: an `image` block in a section, and a picture on a do or don't item (`{text, image}`). `astryx docs`, `--json` and `docs()` print each picture as its text alternative (an `Image: <alt>` line, or an item's text then `(Image: <alt>)`), so their response types and the `ReferenceContentBlock` union are unchanged. `docs(topic, section, {images: true})` returns the pictures themselves, with docsite paths, through its own `…WithImages` response types. An integration's own docs author no images: `astryx doctor integration docs` and `astryx integration check` report `image_in_integration_doc`.

@marie-lucas
