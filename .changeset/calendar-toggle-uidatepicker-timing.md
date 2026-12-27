---
'@astryxdesign/core': patch
---

[feat] The calendar in the DateInput and DateTimeInput bottom sheets now toggles to its month and year wheels like the iOS date picker, wherever the sheet shows and with any pointer:

- The month/year toggle cross-fades over `--duration-medium-min` (225 ms in the neutral theme, the token nearest iOS's 0.25 s there), where DateInput used a quick linear fade and DateTimeInput an instant swap. The wheels arrive on the theme's entrance curve and leave on its exit curve, over the calendar, which stays drawn beneath them.
- The title's chevron points along the reading direction and turns a quarter turn to point down while the wheels show, on the theme's move curve. In DateInput it was a down chevron that flipped up; in DateTimeInput it was a down chevron that stayed still.

The motion follows the sheet, not the pointer, so a sheet shown to a mouse (`presentation="bottom-sheet"`) toggles the same way. When Done closes the wheels with keyboard focus on it, focus moves to the title.

With Reduce Motion on, nothing travels: the toggle cross-fades in 200 ms and the chevron changes at once.

@vjeux
