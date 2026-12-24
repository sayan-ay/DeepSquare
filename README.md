# Stockfish Analyser API

A Node.js REST API for analysing chess positions with Stockfish. Submit a position in FEN notation and receive a best-move recommendation and the engine's principal variations.

## Requirements

- Node.js 22 or newer
- npm
- Windows (x64 or ARM64), Linux (x64, ARM64, or RISC-V 64-bit), or macOS (x64 or ARM64)
- Internet access to GitHub and `tar` available on your PATH during installation

## Setup

**Stockfish installs automatically** when you install the project dependencies. You can skip manual engine setup.

```sh
npm install
```

npm runs `scripts/install-stockfish.js` as a `postinstall` hook. The script detects your operating system and CPU architecture, downloads the matching Stockfish 19 archive from the official GitHub release, and extracts the engine to `binaries/stockfish.exe` on Windows or `binaries/stockfish` on Linux and macOS.

If you disabled npm install scripts or need to retry the download, run this command from the project root:

```sh
node scripts/install-stockfish.js
```

### Server configuration

The server reads configuration from `process.env`. Set variables in your shell or deployment environment before starting the app:

| Variable         | Purpose                          |
| ---------------- | -------------------------------- |
| `PORT`           | Port for the HTTP server.        |
| `ENGINE_THREADS` | Intended Stockfish thread count. |
| `ENGINE_HASH`    | Stockfish hash-table size.       |

Although a `.env` file may be present locally, this application does not currently load it automatically. There is no default port configured in the application, so set `PORT` explicitly.

Start the server with:

```sh
npm start
```

For development, use `npm run dev` to restart the server automatically with Nodemon. Once the server is running, open `/api-docs` to explore the API in Swagger UI.

## API

### `POST /api/analyse`

Send a JSON object with `Content-Type: application/json`. The API requires `fen`, `depth`, and `variations`. Add `searchStrength` to limit the number of nodes Stockfish searches.

| Field            | Type    | Requirements                                                             |
| ---------------- | ------- | ------------------------------------------------------------------------ |
| `fen`            | string  | Valid FEN notation; newline characters are not allowed.                  |
| `depth`          | integer | From 1 to 30, inclusive.                                                 |
| `variations`     | integer | From 1 to 5, inclusive. Controls Stockfish MultiPV.                      |
| `searchStrength` | string  | Optional. Use a lowercase preset from the table below.                   |

Example request using only the depth limit:

```json
{
  "fen": "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 4 7",
  "depth": 10,
  "variations": 1
}
```

Omitting `searchStrength` sets no node limit. If you add `"searchStrength": "quick"`, Stockfish can finish before depth 10 if it reaches 100,000 nodes first. Sending `null`, an empty string, or an unknown preset returns HTTP 400.

| Strength    | Node limit |
| ----------- | ---------: |
| `quick`     |    100,000 |
| `light`     |    500,000 |
| `standard`  |  1,000,000 |
| `detailed`  |  5,000,000 |
| `deep`      | 10,000,000 |
| `extensive` | 50,000,000 |

Example response for the position above (results can vary between searches):

```json
{
  "moveRecommendation": {
    "bestMove": "h2h3",
    "ponder": "c6a5"
  },
  "info": [
    {
      "multipv": 1,
      "depth": 10,
      "seldepth": 15,
      "nodes": 18067,
      "nps": 785521,
      "scoreType": "cp",
      "score": 17,
      "pv": ["h2h3", "c6a5"],
      "resultPrediction": {
        "win": 35,
        "draw": 956,
        "lose": 9
      }
    }
  ]
}
```

`moveRecommendation.ponder` is the expected reply or `null` when Stockfish omits it. The `info` array contains the latest parsed evaluation for each variation. `scoreType` identifies a score in centipawns (`cp`) or a mate distance (`mate`). When Stockfish provides win, draw, and loss estimates, `resultPrediction` reports them per 1,000 games.

### Errors and limits

| Status | Meaning                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------- |
| `200`  | Analysis completed.                                                                                     |
| `400`  | Invalid FEN, depth, variation count, or search strength. The response contains an `error` message.      |
| `429`  | Rate limit exceeded. The response is `{"error":"Too many analysis requests. Please try again later."}`. |
| `500`  | The engine analysis failed. The response contains an `error` message.                                   |

Each application process allows 10 analysis requests per minute per client IP. CORS is currently configured to allow all origins.

## Engine behavior and current limitations

- The API currently uses **one shared Stockfish process** and places analysis requests in a FIFO queue. Requests are processed one at a time; there is no engine pool yet.
- The engine process is restarted if it exits unexpectedly.
- `ENGINE_THREADS` and `ENGINE_HASH` are read by the engine module, but `.env` is not loaded by the application. Verify the Stockfish UCI options and configuration when setting these values.
- No automated test suite is configured yet; the current `npm test` script is a placeholder that exits with an error.

## Roadmap and ambitions

The long-term goal is to help players review entire games and give developers a reliable analysis API for chess apps, training tools, and interactive boards.

- **Engine pooling** — Run several Stockfish workers so independent positions can be analysed in parallel. Queue requests when all workers are busy and tune each worker's thread count and hash size to fit the host's CPU and memory.
- **Full-game review** — Accept a game in PGN format, compare each move with Stockfish's recommendation, and highlight turning points where the evaluation changed most.
- **Live analysis** — Stream scores and candidate lines as the search deepens so players can explore a position while Stockfish is still thinking.
- **Analysis caching** — Reuse results for repeated positions when the search settings and engine version match.
- **Reliability** — Add automated tests for move parsing, request validation, and recovery after an engine crash.

## Project structure

```text
.
├── binaries/                  # Stockfish executable created during installation
├── scripts/
│   └── install-stockfish.js   # Downloads and installs Stockfish for the host
├── lib/
│   ├── analysis.js            # Analysis queue and engine orchestration
│   ├── engine.js              # Stockfish process and UCI communication
│   └── parser.js              # Analysis output parsing
├── middlewares/
│   └── analysis-limiter.js    # Per-process rate limiting
├── routes/
│   └── analyseRoute.js        # POST /api/analyse endpoint
├── index.js                   # Express app setup
└── swagger.json               # OpenAPI specification
```
