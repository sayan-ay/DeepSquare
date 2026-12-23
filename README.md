# Stockfish Analyser API

A Node.js REST API for analysing chess positions with a locally bundled Stockfish engine. Submit a position in FEN notation and receive a best-move recommendation and the engine's principal variations.

## Requirements

- Node.js 22 or newer
- npm
- A supported OS/architecture with its Stockfish binary present in `binaries/`

The current engine selection supports Windows x64, Linux x64, Linux ARM64, Linux RISC-V 64-bit, macOS x64, and macOS ARM64. The matching executable must exist in `binaries/`.

## Setup

```sh
npm install
```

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

The start script uses Nodemon to launch `index.js`.

> **Current startup issue:** `lib/analysis.js` assigns its export through `modules.exports` rather than Node's `module.exports`. As written, importing the analysis module throws a `ReferenceError`, so fix this typo before the API can start successfully.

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

Analysis is rate-limited to 10 requests per minute per application process. CORS is currently configured to allow `http://localhost:3000` with credentials.

## Engine behavior and current limitations

- The API currently uses **one shared Stockfish process** and places analysis requests in a FIFO queue. Requests are processed one at a time; there is no engine pool yet.
- The engine process is restarted if it exits unexpectedly.
- `ENGINE_THREADS` and `ENGINE_HASH` are read by the engine module, but `.env` is not loaded by the application. Verify the Stockfish UCI options and configuration when setting these values.
- `swagger.json` contains the OpenAPI 3.0.3 specification. Swagger UI is installed as a dependency but is not currently mounted as an HTTP route.
- No automated test suite is configured yet; the current `npm test` script is a placeholder that exits with an error.

## Roadmap

### Future improvement: engine pooling

Engine pooling is a planned future enhancement, not an implemented feature. The current single-engine queue could be replaced with a configurable pool of Stockfish worker processes. A pool could assign each analysis to an idle worker, queue work when all workers are busy, and restart unhealthy workers. Pool size and per-engine thread/hash settings should be tuned together to avoid oversubscribing CPU and memory. Each worker will also need isolated UCI event handling so concurrent analyses cannot interfere with one another.

## Project structure

```text
.
├── binaries/                  # Bundled Stockfish executables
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
