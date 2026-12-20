export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startScheduler } = await import("./lib/studio");
  const { sweepOrphanedStreams } = await import("./lib/livestream");
  const { sweepEdits } = await import("./lib/editor");
  startScheduler();
  sweepOrphanedStreams().catch(() => {});
  sweepEdits().catch(() => {});
}
