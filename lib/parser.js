const { parseInfo } = require("@hum2a/stockfish-studio");

module.exports.parseInfoMultipv = (lastInfo) => {
  const variations = {};
  for (const line of lastInfo) {
    const info = parseInfo(line);

    if (!info) {
      console.warn("Unparsed Stockfish line:", line);
      continue;
    }

    const tokens = line.split(/\s+/);
    const wdlIndex = tokens.indexOf("wdl");

    if (wdlIndex !== -1) {
      info.resultPrediction = {
        win: Number(tokens[wdlIndex + 1]),
        draw: Number(tokens[wdlIndex + 2]),
        lose: Number(tokens[wdlIndex + 3]),
      };
    }

    variations[info.multipv] = info;
  }

  console.log(variations);

  return Object.values(variations);
};
