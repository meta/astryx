---
'@astryxdesign/core': patch
---

[fix] Button: keep the button promoted to a composited layer with will-change: transform and a 0.9999 resting scale at fractional DPRs so press scaling no longer shifts label text by 1px (switches label rendering at fractional DPRs from ClearType to grayscale AA; 1x, 2x, and prefers-reduced-motion remain unchanged)
@Geervan
