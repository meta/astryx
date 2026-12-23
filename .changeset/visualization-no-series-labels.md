---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs no longer draw series names in the plot. Lines use the legend, in the same series order as the tooltip and the table; stacks use legend order and a 1px separator; candlesticks keep their Up and Down marks; group names under grouped bars stay, as category labels. The Recharts, D3 and Vega-Lite line and stacked recipes stop drawing end and segment names. On a chart with several lines, the docs say the legend, the tooltip and the data table identify each series.
@marie-lucas
