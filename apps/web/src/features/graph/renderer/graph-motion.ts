import type { GraphologyGraph } from "./adapter";

export function createGraphMotion(
  graph: GraphologyGraph,
  schedule: typeof requestAnimationFrame = requestAnimationFrame,
  cancel: typeof cancelAnimationFrame = cancelAnimationFrame,
) {
  const base = new Map<string, { x: number; y: number; phase: number }>();
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  graph.forEachNode((id, node) => {
    const phase = base.size * 2.399963;
    base.set(id, { x: node.x, y: node.y, phase });
    minX = Math.min(minX, node.x);
    maxX = Math.max(maxX, node.x);
    minY = Math.min(minY, node.y);
    maxY = Math.max(maxY, node.y);
  });
  const amplitude = Math.max(maxX - minX, maxY - minY, 1) * 0.004;
  const interval = graph.order > 1500 ? 250 : 100;
  let frame: number | null = null;
  let last = -Infinity;
  let running = false;
  function draw(time: number) {
    if (!running) return;
    if (time - last >= interval) {
      last = time;
      graph.updateEachNodeAttributes(
        (id, attrs) => {
          const origin = base.get(id)!;
          return {
            ...attrs,
            x: origin.x + amplitude * Math.sin(time / 2600 + origin.phase),
            y: origin.y + amplitude * Math.cos(time / 3100 + origin.phase),
          };
        },
        { attributes: ["x", "y"] },
      );
    }
    frame = schedule(draw);
  }
  return {
    setEnabled(enabled: boolean) {
      if (enabled === running) return;
      running = enabled;
      if (enabled) {
        last = -Infinity;
        frame = schedule(draw);
      } else if (frame !== null) {
        cancel(frame);
        frame = null;
      }
    },
    dispose() {
      running = false;
      if (frame !== null) cancel(frame);
      frame = null;
    },
  };
}
