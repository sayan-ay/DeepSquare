const { spawn } = require("node:child_process");
const path = require("path");
const readline = require("readline");
const os = require("os");

const binary = os.platform() === "win32" ? "stockfish.exe" : "stockfish";

const binaryPath = path.join(__dirname, "..", "binaries", binary);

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
  engine.stderr.on("data", (data) => {
    console.error(data.toString());
  });

  const handleInit = (line) => {
    if (line === "uciok") {
      engine.stdin.write(
        `setoption name Threads value  ${process.env.ENGINE_THREADS} 2\n`,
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
  ready = false;
  if (engine && engine.stdin.writable) {
    engine.stdin.write("quit\n");
  }
}
process.on("SIGINT", shutdownEngine);
process.on("SIGTERM", shutdownEngine);

module.exports.useEngine = (fen, depth = 20, multipv = 1, nodes) => {
  return new Promise((resolve, reject) => {
    if (!engine || !ready)
      return reject(new Error("No running engine currently"));
    let lastInfo = [];
    let bestMove = "";

    const handleLine = (line) => {
      if (line.startsWith("info depth")) {
        lastInfo.push(line);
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
    if (nodes) engine.stdin.write(`go depth ${depth} nodes ${nodes}\n`);
    else engine.stdin.write(`go depth ${depth} \n`);
  });
};
