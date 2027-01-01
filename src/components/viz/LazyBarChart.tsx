"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { MetricBarChart } from "./MetricBarChart";

const CHART_HEIGHT = 168;

/** Empty chart-sized space, so nothing shifts when the chart appears. */
const Placeholder = () => <div aria-hidden style={{ height: CHART_HEIGHT }} />;

// The charting library (the largest part of Stats' JavaScript) loads only when a chart is needed.
const Chart = dynamic(() => import("./MetricBarChart").then((m) => m.MetricBarChart), {
  ssr: false,
  loading: Placeholder,
});

/**
 * A bar chart that loads and draws only once it's (nearly) on screen. Slides that
 * are swiped away sideways aren't drawn until they're shown, which keeps opening
 * Stats light even with many metrics.
 */
export function LazyBarChart(props: ComponentProps<typeof MetricBarChart>) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={box} style={{ minHeight: CHART_HEIGHT }}>
      {visible ? <Chart {...props} /> : <Placeholder />}
    </div>
  );
}
