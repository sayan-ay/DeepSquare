const { spawn } = require("node:child_process");
const path = require("path");
const readline = require("readline");
const os = require("os");
const fs = require("fs");

const platform = os.platform();
const arch = os.arch();

let binary;

if (platform === "win32" && arch === "x64") {
  binary = "stockfish-windows-x64.exe";
} else if (platform === "linux" && arch === "x64") {
  binary = "stockfish-linux-x86-64";
} else if (platform === "linux" && arch === "arm64") {
  binary = "stockfish-linux-arm64";
} else if (platform === "linux" && arch === "riscv64") {
  binary = "stockfish-linux-riscv64";
} else if (platform === "darwin" && arch === "arm64") {
  binary = "stockfish-macos-arm64";
} else if (platform === "darwin" && arch === "x64") {
  binary = "stockfish-macos";
} else {
  throw new Error("Unsupported platform or architecture");
}

const binaryPath = path.join(__dirname, "..", "binaries", binary);

if (platform === "darwin" || platform === "linux")
  fs.chmodSync(binaryPath, 0o755);

let shuttingDown = false;
let rl;
let engine;
let ready = false;

function startEngine() {
  if (shuttingDown) return;
  engine = spawn(binaryPath);

  rl = readline.createInterface({ input: engine.stdout });

  engine.on("error", console.error);
  engine.stdin.on("error", console.error);

  const handleInit = (line) => {
    if (line === "uciok") {
      engine.stdin.write(
        `setoption name Threads  ${process.env.ENGINE_THREADS} 2\n`,
      );
      engine.stdin.write(
        `setoption name Hash value ${process.env.ENGINE_HASH}\n`,
      );
      engine.stdin.write("setoption name UCI_ShowWDL value true\n");
      engine.stdin.write("isready\n");
    } else if (line === "readyok") {
      ready = true;
      rl.off("line", handleInit);
    }
  };

  rl.on("line", handleInit);

  engine.once("close", () => {
    ready = false;
    rl.close();
    engine = null;
    rl = null;
    if (!shuttingDown) setTimeout(startEngine, 1000);
  });

  engine.stdin.write("uci\n");
}

startEngine();

function shutdownEngine() {
  shuttingDown = true;
  engine.stdin.write("quit\n");
}
process.on("SIGINT", shutdownEngine);
process.on("SIGTERM", shutdownEngine);

module.exports.useEngine = (fen, depth = 20, multipv = 1, nodes = 1000000) => {
  return new Promise((resolve, reject) => {
    if (!engine || !ready)
      return reject(new Error("No running engine currently"));
    let lastInfo = [];
    let bestMove = "";
    let lastDepth = 0;

    const handleLine = (line) => {
      if (line.startsWith("info depth")) {
        let currentDepth = Number(line.split(" ")[2]);

        if (currentDepth > lastDepth) {
          lastDepth = currentDepth;
          lastInfo = [];
        }
        if (currentDepth === lastDepth) lastInfo.push(line);
      } else if (line.startsWith("bestmove")) {
        bestMove = line;
        engine.off("close", handleCrash);
        rl.off("line", handleLine);
        resolve({ lastInfo, bestMove });
      }
    };

    const handleCrash = () => {
      reject(new Error("Stockish crashed during analysis "));
    };

    engine.once("close", handleCrash);
    rl.on("line", handleLine);
    engine.stdin.write(`setoption name MultiPV  value ${multipv}\n`);
    engine.stdin.write(`position fen ${fen}\n`);
    engine.stdin.write(`go depth ${depth} nodes ${nodes}\n`);
  });
};
