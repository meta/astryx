---
'@astryxdesign/core': patch
---

[fix] `applyFilters` from `usePowerSearchConfig` and `createPowerSearchConfig` now reads a date filter's value as its whole calendar day, the day the `PowerSearch` token shows. "Between Jan 1 and Jan 5" keeps every row of Jan 5, a one-day range keeps every row of that day, "after Jan 5" starts on Jan 6, and "before Jan 5" ends with Jan 4. Before, a picked day counted only as its midnight, so "between" dropped the rest of the end day and "after" kept it. Both functions take a new optional third argument, `{timezoneID}`: pass the `timezoneID` you give `PowerSearch`, and a day starts and ends in that zone, daylight-saving days included. Without it, a day is its UTC day. `toSearchFilters` takes the same `{timezoneID}` as a fourth argument, so a date picked in a `useTableFiltering` column names the same day. Values that your code sets follow the same rule: a `date_absolute` value or an absolute range part with a time of day counts as its whole day, and a now or relative range part counts as the whole day it falls on, so a range from 7 days ago to now runs from the start of that day to the end of today, and a range from an hour ago to now covers all of today. The filter value that `PowerSearch` emits is unchanged.

@xkjr
