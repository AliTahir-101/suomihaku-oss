import { init, use as registerCharts } from "echarts/core";
import { LineChart, BarChart, PieChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  AriaComponent,
  DataZoomComponent,
  LegendComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
registerCharts([
  LineChart,
  BarChart,
  PieChart,
  GridComponent,
  TooltipComponent,
  AriaComponent,
  DataZoomComponent,
  LegendComponent,
  SVGRenderer,
]);
export { init };
