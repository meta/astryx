# @astryxdesign/react-native

## Unreleased

- First canary in this repository: the components, the router, the theme, the native platform layer for iOS and
  Android, and the `astryx rn` commands. The package is a lab package: it publishes to the `canary` tag only, at the
  version of `@astryxdesign/core` for the same commit.
- The stack navigator (`createStack`, its options and option helpers, `StackHeader` and its parts, the screen scroll
  helpers, `StackActions`, `stackRouter` and the stack types) ships in `./navigation` with the rest of the router: the
  package is in lab as a whole, so it has no `./unstable/*` entries.
- Neutral on iOS and Android: every text role (headings 1 to 6, large, body, label, supporting, code) takes the size and
  line height of Neutral's touch text at every width, and `size.elementSm/Md/Lg` are 28 / 36 / 44 on both platforms;
  inside the header and tab bars Neutral's controls keep their bar sizes.
- Neutral on iOS and Android: a md Button that the library draws (the default presentation) is 34.333 tall, from the new
  optional token `size.buttonMd` (custom property `--size-button-md`). A glass Button (`surface="glass"`) keeps its
  touch-target capsule (44 on iOS, 48 on Android), a `presentation="native"` Button on Android stays 40, and inside the
  header and tab bars Neutral's controls keep their bar sizes. Other md controls keep `size.elementMd`; a theme that
  sets no `size.buttonMd` draws Button md at `size.elementMd` on iOS and 40 on Android. In a connected group
  (ButtonGroup, InputGroup) a md Button takes the group's control height, `size.elementMd`, in every theme: on
  Android it is 32 in Stone and the other themes with a 32 field (was 40, taller than the field).
- Between two adjacent buttons in a stack, each button's extra tap area stops at half the gap, so they never overlap;
  elsewhere it meets the platform minimum. The cap applies on the sides where a Stack, HStack or VStack places a Button
  or IconButton directly next to another one (on both axes when the stack wraps); the members of a connected
  ButtonGroup touch, so they pad nothing into each other.
- iOS native button: the fitting size rounds up to the device pixel instead of whole points, so the medium button
  reports 34.333 pt at 3x.
