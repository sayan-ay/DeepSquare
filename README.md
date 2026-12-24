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

Analyse a chess position. Send a JSON request body with all four fields:

| Field            | Type    | Requirements                                                             |
| ---------------- | ------- | ------------------------------------------------------------------------ |
| `fen`            | string  | Valid FEN notation; newline characters are not allowed.                  |
| `depth`          | integer | From 1 to 30, inclusive.                                                 |
| `variations`     | integer | From 1 to 5, inclusive. Controls Stockfish MultiPV.                      |
| `searchStrength` | string  | One of `quick`, `light`, `standard`, `detailed`, `deep`, or `extensive`. |

Example request:

```json
{
  "fen": "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 4 7",
  "depth": 18,
  "variations": 3,
  "searchStrength": "standard"
}
```

`searchStrength` selects a node limit in addition to the requested depth:

| Strength    | Node limit |
| ----------- | ---------: |
| `quick`     |    100,000 |
| `light`     |    500,000 |
| `standard`  |  1,000,000 |
| `detailed`  |  5,000,000 |
| `deep`      | 10,000,000 |
| `extensive` | 50,000,000 |

Successful responses have this general shape (values are illustrative):

```json
{
  "moveRecommendation": {
    "bestMove": "e2e4",
    "ponder": null
  },
  "info": [
    {
      "multipv": 1,
      "depth": 18,
      "scoreType": "cp",
      "score": 25,
      "pv": ["e2e4", "e7e5"],
      "resultPrediction": {
        "win": 0,
        "draw": 0,
        "lose": 0
      }
    }
  ]
}
```

The `info` array contains the latest parsed information for each variation. `resultPrediction` is included when Stockfish provides WDL data.

### Errors and limits

| Status | Meaning                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------- |
| `200`  | Analysis completed.                                                                                     |
| `400`  | Invalid FEN, depth, variation count, or search strength. The response contains an `error` message.      |
| `429`  | Rate limit exceeded. The response is `{"error":"Too many analysis requests. Please try again later."}`. |
| `500`  | The engine analysis failed. The response contains an `error` message.                                   |

Analysis is rate-limited to 10 requests per minute per application process. CORS is currently configured to allow all origins.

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
