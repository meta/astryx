---
'@astryxdesign/cli': patch
---

[docs] The `visualization` docs keep series names out of the plot and identify series by the legend. The legend lists each series in plot order, and hovering a legend item or giving it keyboard focus highlights that series and dims the others to 20%. Stacks also get a 1px separator, candlesticks keep their Up and Down marks, and group names under grouped bars stay as category labels. Reference lines, targets, and other annotations keep their labels. The docs say that in a static view only color tells lines apart, and that Astryx Charts doesn't highlight from its legend yet. The shared legend recipe adds the highlight, and the Recharts, D3, and Vega-Lite stacked-bar, line, and bars-and-a-line recipes dim the other series.
@marie-lucas
