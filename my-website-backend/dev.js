const { spawn } = require("child_process");

process.env.NODE_ENV = "development";
process.env.PORT = process.env.PORT || "3001";

const server = spawn(process.execPath, ["--watch", "server-mysql.js"], {
  cwd: __dirname,
  env: process.env,
  stdio: "inherit",
});

server.on("error", (error) => {
  console.error("Failed to start the development server:", error.message);
  process.exitCode = 1;
});

server.on("exit", (code) => {
  process.exitCode = code === null ? 1 : code;
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill(signal));
}
