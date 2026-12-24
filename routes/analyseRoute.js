const { Router } = require("express");
const { Analyse } = require("../lib/analysis.js");
const { parseBestMove } = require("@hum2a/stockfish-studio");
const { parseInfoMultipv } = require("../lib/parser.js");
const chess = require("chess.js");
const { analysisLimiter } = require("../middlewares/analysis-limiter.js");

const router = Router();

const searchStrengths = {
  quick: 100000,
  light: 500000,
  standard: 1000000,
  detailed: 5000000,
  deep: 10000000,
  extensive: 50000000,
};

router.post("/analyse", analysisLimiter, async (req, res) => {
  const { fen, depth, variations, searchStrength } = req.body ?? {};

  if (typeof fen !== "string" || /[\r\n]/.test(fen)) {
    return res.status(400).json({
      error: "Invalid FEN input",
    });
  }

  const validationResult = chess.validateFen(fen);

  if (!validationResult.ok) {
    return res.status(400).json({ error: validationResult.error });
  }

  if (
    depth !== undefined &&
    (!Number.isInteger(depth) || depth < 1 || depth > 30)
  ) {
    return res.status(400).json({
      error: "Depth must be an integer between 1 and 30",
    });
  }

  if (
    variations !== undefined &&
    (!Number.isInteger(variations) || variations < 1 || variations > 5)
  ) {
    return res.status(400).json({
      error: "Variations must be an integer between 1 and 5",
    });
  }

  let nodes;

  if (searchStrength !== undefined) {
    if (
      typeof searchStrength !== "string" ||
      !Object.hasOwn(searchStrengths, searchStrength)
    ) {
      return res.status(400).json({
        error: "Invalid search strength",
      });
    }

    nodes = searchStrengths[searchStrength];
  }

  try {
    const { lastInfo, bestMove } = await Analyse(fen, depth, variations, nodes);
    res.json({
      moveRecommendation: parseBestMove(bestMove),
      info: parseInfoMultipv(lastInfo),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
