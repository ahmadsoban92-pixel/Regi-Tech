import { spawn, spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const cwd = process.cwd();
const children = [];

async function waitFor(url, child) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) throw new Error(`Local test server stopped before ${url} was ready.`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch {
      // Wait for the local test server to start.
    }
    await delay(250);
  }
  throw new Error(`Local test server did not become ready at ${url}.`);
}

function stopChildren() {
  for (const child of children.reverse()) {
    if (!child.pid) continue;
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
  }
}

let status = 1;
try {
  const mock = spawn(process.execPath, ["tests/responsive/mock-supabase.mjs"], { cwd, stdio: "ignore" });
  children.push(mock);
  await waitFor("http://127.0.0.1:3101/health", mock);

  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3100"], {
    cwd,
    stdio: "ignore",
    env: { ...process.env, SUPABASE_URL: "http://127.0.0.1:3101", SUPABASE_SECRET_KEY: "responsive-test-only-key" },
  });
  children.push(app);
  await waitFor("http://127.0.0.1:3100/design?new=1", app);

  status = await new Promise((resolve) => {
    const runner = spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)], { cwd, stdio: "inherit" });
    runner.once("exit", (code) => resolve(code ?? 1));
    runner.once("error", () => resolve(1));
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
} finally {
  stopChildren();
  process.exit(status);
}
