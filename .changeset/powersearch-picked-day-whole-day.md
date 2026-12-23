---
'@astryxdesign/core': patch
---

[fix] `usePowerSearchConfig` and `createPowerSearchConfig`: `applyFilters` now treats a day picked in a date filter as the whole day, as the filter's token shows it. "Between Jan 1 and Jan 5" keeps every row of Jan 5, a one-day range keeps every row of that day, and "after Jan 5" starts on Jan 6. Before, a picked day counted only as its midnight, so "between" dropped the rest of the end day and "after" kept it. The filter value that `PowerSearch` emits is unchanged. A `date_absolute` value or an absolute range end that your code sets to midnight UTC also counts as the whole UTC day. A value with any other time of day, and a range end that is now or relative, still compares as an exact instant. So does a day picked in a `PowerSearch` that sets `timezoneID` to a zone whose midnight is not UTC midnight, because the filter value does not carry the zone.

@xkjr
