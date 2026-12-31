---
'@astryxdesign/core': patch
---

[feat] AlertDialog: on a compact window (the theme's compact definition: by default narrower than 768px or shorter than 500px), with a mouse as under a finger, the two actions share a row in equal halves, Cancel leading, when each label fits its half on one line. When one does not, they stack, the destructive action above Cancel. Before, a mouse stacked them at 640px and below even when both labels fit, and a landscape phone, a small tablet or a narrow desktop window used a trailing row. Right to left, Cancel leads on the right. CSS lays the actions out, so nothing measures them. Where the browser supports `reading-flow`, as Chrome does, Tab follows the screen. In Safari and Firefox, which do not support it yet, Tab reaches the destructive action before Cancel in a shared row; Cancel still takes focus when the alert opens.

@vjeux
