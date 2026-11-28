/// <reference lib="webworker" />
import Graph from "graphology";
import forceAtlas2 from "graphology-layout-forceatlas2";

/**
 * Bounded ForceAtlas2 refinement worker for the workspace renderer.
 *
 * The graph arrives as flat arrays (ids, edge endpoint index pairs, seeded
 * positions and sizes), is rebuilt as a graphology multigraph here, and is
 * refined in chunks so intermediate positions stream back to the renderer.
 *
 * Two phases, driven by the "continuous" flag of the start message and the
 * "idle" message:
 * - Refinement: back-to-back chunks inside a wall-clock budget.
 * - Living phase: when continuous, the run does not end at the budget —
 *   it switches to one gentle iteration every idleIntervalMs so the graph
 *   keeps breathing during ordinary interaction. Nothing in this phase
 *   depends on camera or selection state; only a "stop" message ends it.
 * When not continuous, the budget end terminates the run as before.
 *
 * The supervisor terminates the worker on completion, graph replacement and
 * unmount, so no worker outlives its layout.
 */
type StartMessage = {
  type: "start";
  ids: string[];
  edges: Uint32Array;
  positions: Float32Array;
  sizes: Float32Array;
  settings: Record<string, unknown>;
  budgetMs: number;
  chunkIterations: number;
  continuous?: boolean;
  idleIntervalMs?: number;
};
type StopMessage = { type: "stop" };
type IdleMessage = { type: "idle"; on: boolean };
type Inbound = StartMessage | StopMessage | IdleMessage;

const IDLE_INTERVAL_MS = 250;

let stopped = false;
let continuous = false;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

self.onmessage = (event: MessageEvent<Inbound>) => {
  const message = event.data;
  if (message.type === "stop") {
    stopped = true;
    return;
  }
  if (message.type === "idle") {
    continuous = message.on;
    return;
  }
  if (message.type !== "start") return;
  stopped = false;
  continuous = Boolean(message.continuous);
  const idleInterval = message.idleIntervalMs ?? IDLE_INTERVAL_MS;
  const layout = new Graph({ multi: true, type: "directed" });
  const indexOf = new Map<string, number>();
  message.ids.forEach((id, index) => {
    indexOf.set(id, index);
    layout.addNode(id, {
      x: message.positions[index * 2]!,
      y: message.positions[index * 2 + 1]!,
      size: message.sizes[index] ?? 1,
    });
  });
  for (let index = 0; index < message.edges.length; index += 2) {
    const source = message.ids[message.edges[index]!]!;
    const target = message.ids[message.edges[index + 1]!]!;
    if (layout.hasNode(source) && layout.hasNode(target))
      layout.addEdge(source, target);
  }
  const settings = forceAtlas2.inferSettings(layout);
  const postPositions = () => {
    const positions = new Float32Array(layout.order * 2);
    layout.forEachNode((id, attributes) => {
      const index = indexOf.get(id)!;
      positions[index * 2] = attributes.x;
      positions[index * 2 + 1] = attributes.y;
    });
    self.postMessage({ type: "tick", positions }, [positions.buffer]);
  };
  const started = performance.now();
  const run = async () => {
    while (!stopped && performance.now() - started < message.budgetMs) {
      forceAtlas2.assign(layout, {
        iterations: message.chunkIterations,
        settings: { ...settings, ...message.settings },
      });
      postPositions();
    }
    if (stopped) {
      self.postMessage({ type: "done" });
      return;
    }
    self.postMessage({ type: "settled" });
    if (!continuous) {
      self.postMessage({ type: "done" });
      return;
    }
    // Living phase: one gentle iteration per interval keeps the layout
    // micro-drifting for as long as the renderer is mounted. Switching the
    // continuous flag off pauses the loop in place — no computation, no
    // ticks — and switching it back on resumes without a restart.
    while (!stopped) {
      await sleep(idleInterval);
      if (stopped || !continuous) continue;
      forceAtlas2.assign(layout, {
        iterations: 1,
        settings: { ...settings, ...message.settings },
      });
      postPositions();
    }
    self.postMessage({ type: "done" });
  };
  void run();
};
