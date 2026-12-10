---
'@astryxdesign/core': minor
---

[breaking] A `-u-ca-` keyword in the `InternationalizationProvider` `locale` selects the calendar when neither the provider nor the component sets `calendar`. `th-TH-u-ca-buddhist` now shows Buddhist years in `Calendar`, `DateInput`, `DateRangeInput`, and `DateTimeInput`, and in the built-in date formats of `Timestamp` (the `system_*` formats stay Gregorian ISO), `PowerSearch`, and Lab's `Schedule`, where it showed Gregorian dates before. `Chart` and `ChartAxis` in `@astryxdesign/charts` pass that calendar to `formatXValue` and `formatTick`. When the keyword selects a calendar other than `gregory` or `iso8601` and the runtime can show it, `DateInput` and `DateTimeInput` open the Astryx bottom sheet on a touch screen where they opened the native date control, and `presentation="native"` shows the Astryx picker and warns in development. A calendar that needs `Temporal` still shows Gregorian dates, and keeps the native control, where the runtime lacks it. A component's `calendar` prop and the provider's `calendar` prop still take precedence. The keyword `islamic` resolves to `islamic-tbla`, as TC39's Intl era and monthCode proposal resolves it; a `calendar="islamic"` prop stays an unknown identifier. Any other keyword outside `CalendarSystem` resolves to Gregorian and warns once in development. A locale without the keyword, such as `fa-IR`, still shows Gregorian dates. Date values stay Gregorian ISO strings.

**Migration:** Set `calendar="gregory"` on `InternationalizationProvider` to keep Gregorian dates when its `locale` carries a `-u-ca-` keyword.

@nynexman4464
