const os = require("os");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { pipeline } = require("stream/promises");

const platform = os.platform();
const arch = os.arch();

const version = "sf_19";

let binary;

if (platform === "win32" && arch === "x64") {
  binary = "stockfish-windows-x86-64-universal.zip";
} else if (platform === "win32" && arch === "arm64") {
  binary = "stockfish-windows-arm64-universal.zip";
} else if (platform === "linux" && arch === "x64") {
  binary = "stockfish-linux-x86-64-universal.tar.gz";
} else if (platform === "linux" && arch === "arm64") {
  binary = "stockfish-linux-arm64-universal.tar.gz";
} else if (platform === "linux" && arch === "riscv64") {
  binary = "stockfish-linux-riscv64-universal.tar.gz";
} else if (platform === "darwin" && (arch === "x64" || arch === "arm64")) {
  binary = "stockfish-macos-universal.tar.gz";
} else {
  throw new Error("Unsupported platform or architecture");
}

const url = `https://github.com/official-stockfish/Stockfish/releases/download/${version}/${binary}`;

async function installStockfish() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "stockfish-"));

  const binariesDir = path.join(__dirname, "..", "binaries");
  const archivePath = path.join(tempDir, binary);

  const engineName = platform === "win32" ? "stockfish.exe" : "stockfish";

  const enginePath = path.join(binariesDir, engineName);

  try {
    // Create binaries directory
    fs.mkdirSync(binariesDir, { recursive: true });

    // Download archive
    console.log(`Downloading ${binary}...`);

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Download failed: ${response.status}`);
    }

    await pipeline(response.body, fs.createWriteStream(archivePath));

    // Extract archive
    console.log("Extracting Stockfish...");

    execFileSync("tar", ["-xf", archivePath, "-C", tempDir]);

    // Find the extracted executable
    const files = fs.readdirSync(tempDir, {
      recursive: true,
    });

    const executable = files.find((file) => {
      const fullPath = path.join(tempDir, file);
      const name = path.basename(file);

      return (
        /^stockfish(?:-[a-z0-9-]+)?(?:\.exe)?$/i.test(name) &&
        fs.statSync(fullPath).isFile() &&
        fs.statSync(fullPath).size > 1000000
      );
    });

    if (!executable) {
      throw new Error("Stockfish executable not found");
    }

    // Copy and rename executable
    fs.copyFileSync(path.join(tempDir, executable), enginePath);

    // Grant execution permission
    if (platform !== "win32") {
      fs.chmodSync(enginePath, 0o755);
    }

    console.log(`Stockfish installed at ${enginePath}`);
  } finally {
    // Remove downloaded archive and extracted files
    fs.rmSync(tempDir, {
      recursive: true,
      force: true,
    });
  }
}

installStockfish().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
