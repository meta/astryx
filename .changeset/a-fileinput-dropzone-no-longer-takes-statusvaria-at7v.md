---
'@astryxdesign/core': minor
---

[breaking] A FileInput dropzone no longer takes `statusVariant="attached"`; drop it or pass `detached`.
@imdreamrunner

CLN-0035 (`component:FileInput` FR6, DEC-3) completes the change that 0.7.14 started, when the dropzone default became `detached`.

Old usage:
`<FileInput mode="dropzone" statusVariant="attached">`. A dropzone's tall surface cannot carry an attached message, but through 0.7.x an explicit `attached` still drew it attached.

Replacement:
With `mode="dropzone"`, `statusVariant` takes `detached` or `tooltip`, and defaults to `detached`. TypeScript reports `statusVariant="attached"` beside `mode="dropzone"` as an invalid value. A dropzone that still gets `attached`, from JavaScript or from a `mode` held in a variable typed `'dropzone' | 'input'`, renders `detached`. Input mode keeps `attached` as its default, and `FieldStatusPlacement` keeps `'attached'` for every other field control.

Migration:
Delete `statusVariant="attached"` from the dropzone, or pass `statusVariant="detached"`:

```tsx
// Before
<FileInput
  label="Attachments"
  mode="dropzone"
  statusVariant="attached"
  value={files}
  onChange={setFiles}
  status={status}
/>

// After
<FileInput
  label="Attachments"
  mode="dropzone"
  value={files}
  onChange={setFiles}
  status={status}
/>
```

Codemod:
None. In 0.8.0 a dropzone renders `attached` as `detached` whether or not the attribute stays, so deleting it changes no output; it only clears the type error, which TypeScript reports at each static `statusVariant="attached"` beside `mode="dropzone"`.
