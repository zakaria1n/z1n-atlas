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
  /** Living phase only: re-excite the layout this often (0 disables). */
  breezeIntervalMs?: number;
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
    // micro-drifting for as long as the renderer is mounted. Every breeze
    // interval a tiny deterministic jitter re-excites the forces so the
    // drift stays visible after ForceAtlas2 reaches equilibrium; switching
    // the continuous flag off pauses the loop in place — no computation,
    // no ticks — and switching it back on resumes without a restart.
    const breeze = message.breezeIntervalMs ?? 0;
    let span = 1;
    layout.forEachNode((_id, attributes) => {
      span = Math.max(span, Math.abs(attributes.x), Math.abs(attributes.y));
    });
    let lastBreeze = performance.now();
    let lastBreezeTick = 0;
    let tick = 0;
    while (!stopped) {
      await sleep(idleInterval);
      if (stopped || !continuous) continue;
      tick += 1;
      const ticksSinceBreeze = tick - lastBreezeTick;
      const timeForBreeze =
        breeze > 0 && performance.now() - lastBreeze >= breeze;
      if (timeForBreeze) {
        // Breeze tick: displace every node visibly along a deterministic
        // per-node phase; relaxation stays paused for the following tick so
        // the sway renders before the layout eases back to equilibrium.
        lastBreeze = performance.now();
        lastBreezeTick = tick;
        layout.forEachNode((id, attributes) => {
          const seed = (indexOf.get(id) ?? 0) * 12.9898 + tick * 78.233;
          const wobble = seed - Math.floor(seed);
          const drift = (wobble - 0.5) * 2 * span * 0.03;
          layout.setNodeAttribute(id, "x", attributes.x + drift);
          layout.setNodeAttribute(id, "y", attributes.y + drift * 0.6);
        });
        postPositions();
        continue;
      }
      if (ticksSinceBreeze < 2) {
        postPositions();
        continue;
      }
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
