/** Next.js runs this once when the server starts. It starts the background data schedule. */
export async function register(): Promise<void> {
  // Written as a direct check so the edge build drops the Node-only import.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startWarmLoop } = await import("./lib/warm");
    startWarmLoop();
  }
}
