// Local development only. Keep the database and JWT settings out of Electron.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { parseEnv } = require("node:util");
const { spawn } = require("node:child_process");

let agent;
try {
  agent = parseEnv(readFileSync(join(__dirname, "../../server/.env"), "utf8")).AGENT_SECRET;
} catch {
  console.error("Local startup requires Node 22+ and a readable server/.env.");
  process.exit(1);
}
if (!agent) {
  console.error("Configure AGENT_SECRET in server/.env before starting the local launcher.");
  process.exit(1);
}

const env = { ...process.env, AGENT_SECRET: agent, CAFE_API_URL: "http://localhost:5000" };
delete env.ELECTRON_RUN_AS_NODE;
const forge = require.resolve("@electron-forge/cli/dist/electron-forge.js");
const child = spawn(process.execPath, [forge, "start"], { env, stdio: "inherit" });
child.on("exit", code => process.exitCode = code ?? 1);
