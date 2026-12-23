---
'@astryxdesign/core': patch
---

[feat] On a phone or tablet (a coarse primary pointer), the calendar in the DateInput and DateTimeInput bottom sheets now toggles to its month and year wheels like the iOS date picker:

- The month/year toggle cross-fades over `--duration-medium-min` (225 ms in the neutral theme, the token nearest iOS's 0.25 s there), where DateInput used a quick linear fade and DateTimeInput an instant swap. The wheels arrive on the theme's entrance curve and leave on its exit curve, over the calendar, which stays drawn beneath them.
- The title's chevron points along the reading direction and turns a quarter turn to point down while the wheels show, on the theme's move curve. In DateInput it was a down chevron that flipped up; in DateTimeInput it was a down chevron that stayed still.
- A finger's tapped day takes its selection at once, with no colour transition. A mouse or pen pick keeps the fade, in the touch sheet too.

Where the primary pointer is a mouse or trackpad, the toggle looks and moves as it does today. When Done closes the wheels with keyboard focus on it, focus moves to the title, with any pointer.

With Reduce Motion on, nothing travels. On a phone or tablet the toggle cross-fades in 200 ms and the chevron changes at once. Where the primary pointer is a mouse or trackpad, it changes at once.

@vjeux
