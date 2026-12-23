---
'@astryxdesign/core': patch
---

[fix] PowerSearch `applyFilters` now treats picked date filters as calendar days: a date range includes its whole end day, `before` and `after` exclude the picked day, and an optional `timezoneID` on `createPowerSearchConfig`/`usePowerSearchConfig` lines day boundaries up with the editor. Date fields with `isDateOnly: false` keep instant comparisons, unknown date operators match no rows, and an invalid `timezoneID` matches no day rows instead of throwing.

@sontoriyama
