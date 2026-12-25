# Core (always linked): internal hosts

Views core registers that apps never import; the library reaches them through `/host`.

- `AstryxModalHost` (iOS, revision 1): React Native's Modal host presenting from the top of the presentation stack, so
  the library's drawn sheets can each draw their own window at their own place in the tree (sibling windows). Reached
  through the library's sheet; Android and older binaries keep one shared window. A window that closes while others sit
  above it disappears without animation (behind a snapshot; those above are presented again from the new top, an alert
  it showed goes with it); a window the system cannot bring back is reported dismissed and its sheet closes. Design and risks:
  `docs/architecture/drawn-sheet-windows.md` in the repository.
