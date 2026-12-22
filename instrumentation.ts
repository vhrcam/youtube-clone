export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startScheduler } = await import("./lib/studio");
  const { sweepOrphanedStreams } = await import("./lib/livestream");
  const { sweepEdits } = await import("./lib/editor");
  const { startIngest } = await import("./lib/broadcast");
  startScheduler();
  sweepOrphanedStreams().catch(() => {});
  sweepEdits().catch(() => {});
  startIngest().catch((e) => console.error("live ingest failed:", (e as Error).message));
}
