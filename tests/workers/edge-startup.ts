import { spawn } from "node:child_process";

const workerConfigs = [
  { name: "refresh", config: "wrangler.refresh.jsonc" },
  { name: "weather", config: "wrangler.weather.jsonc" },
  { name: "brain-fetch", config: "wrangler.brain-fetch.jsonc" },
];

async function testWorkerStartup(
  name: string,
  config: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    console.log(`Testing ${name} worker startup with ${config}...`);

    const child = spawn(
      "npx",
      ["wrangler", "dev", "--config", config, "--ip", "127.0.0.1", "--port", "0"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, NODE_ENV: "test" },
      },
    );

    let output = "";
    let resolved = false;

    const finish = (success: boolean, reason?: string) => {
      if (resolved) return;
      resolved = true;
      child.kill();
      if (success) {
        console.log(`${name} worker: OK (started in workerd)`);
      } else {
        console.error(`${name} worker startup failed: ${reason}`);
        console.error(output);
      }
      resolve(success);
    };

    child.stdout?.on("data", (data) => {
      output += data.toString();
      if (output.includes("Ready on")) {
        finish(true);
      }
    });

    child.stderr?.on("data", (data) => {
      output += data.toString();
      if (
        output.includes("Uncaught Error:") ||
        output.includes("error 10021") ||
        output.includes("Prisma.dmmf")
      ) {
        finish(false, "edge runtime error");
      }
    });

    child.on("error", (err) => finish(false, err.message));
    child.on("close", (code) => {
      if (!resolved) finish(code === 0, `exit code ${code}`);
    });

    setTimeout(() => finish(false, "timeout"), 60000);
  });
}

let allPassed = true;
for (const { name, config } of workerConfigs) {
  if (!(await testWorkerStartup(name, config))) {
    allPassed = false;
  }
}

if (allPassed) {
  console.log("All worker edge startup checks passed");
} else {
  process.exit(1);
}
