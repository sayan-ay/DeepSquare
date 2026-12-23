const { useEngine } = require("./engine");

const waitQueue = [];
let engineBusy = false;

modules.exports.Analyse = (fen, depth, multipv, nodes) => {
  return new Promise(async (resolve, reject) => {
    waitQueue.push({
      fen,
      multipv,
      depth,
      nodes,
      resolve,
      reject,
    });

    if (engineBusy) return;

    engineBusy = true;
    while (waitQueue.length > 0) {
      const request = waitQueue.shift();
      try {
        const { lastInfo, bestMove } = await useEngine(
          request.fen,
          request.depth,
          request.multipv,
          request.nodes,
        );
        request.resolve({ lastInfo, bestMove });
      } catch (err) {
        request.reject(err);
      }
    }
    engineBusy = false;
  });
};
