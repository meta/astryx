---
'@astryxdesign/cli': patch
---

[fix] `astryx template <name> --skeleton` reads the page from its parsed JSX instead of text lines: each element keeps its own layout props, the outline starts at what the page itself returns (one-line returns included), and a layout component (a structural component or a stack) nests what it holds, with a JSX-valued prop printed as a slot. JSX in a `const`, a `.map()` callback, a call's arguments, a spread or a helper the page calls is read; a component that holds no layout component prints on one line. (#14726)
@imdreamrunner
