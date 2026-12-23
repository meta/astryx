---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs keep series names out of the plot. Lines use the legend, in the same series order as the tooltip and the data table, which identify each series, and only color tells the plotted lines apart; stacks use legend order and a 1px separator; candlesticks keep their Up and Down marks; group names under grouped bars stay, as category labels. The Recharts, D3 and Vega-Lite line and stacked recipes draw no series names.
@marie-lucas
