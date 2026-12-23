/** Next.js runs this once when the server starts. It starts the background data schedule. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startWarmLoop } = await import("./lib/warm");
  startWarmLoop();
}
