export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { resumeProcessing, startScheduler } = await import("./lib/studio");
  const { sweepEdits } = await import("./lib/editor");
  const { startIngest } = await import("./lib/broadcast");
  startScheduler();
  sweepEdits().catch(() => {});
  resumeProcessing().catch((e) => console.error("resuming uploads failed:", (e as Error).message));
  startIngest().catch((e) => console.error("live ingest failed:", (e as Error).message));
}
