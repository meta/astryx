---
'@astryxdesign/core': patch
---

[fix] PowerSearch `applyFilters` now treats picked date filters as calendar days: a date range includes its whole end day, `before` and `after` exclude the picked day, and an optional `timezoneID` on `createPowerSearchConfig`/`usePowerSearchConfig` lines day boundaries up with the editor. Date fields with `isDateOnly: false` keep instant `before` and `after` comparisons; `between` matches whole calendar days on every date field, including `NOW` and `RELATIVE` parts. A `date_absolute` filter whose operator or field the config lacks matches no rows, and an invalid `timezoneID` matches no date-only or `between` rows instead of throwing. If your app sets `timezoneID` on `PowerSearch`, pass the same zone as the third argument to `createPowerSearchConfig`/`usePowerSearchConfig`; without it, `applyFilters` reads date-only days in UTC.

@sontoriyama
