const { rateLimit } = require("express-rate-limit");

const analysisLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,

  message: {
    error: "Too many analysis requests. Please try again later.",
  },

  standardHeaders: "draft-8",
  legacyHeaders: false,
});

module.exports = { analysisLimiter };
