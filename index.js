const express = require("express");
const cors = require("cors");

const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("./swagger.json");

const analyseRoute = require("./routes/analyseRoute");

const app = express();

app.set("trust proxy", 1);

app.use(cors());
app.use(express.json());

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use((req, res, next) => {
  console.log({
    ip: req.ip,
    ips: req.ips,
    remoteAddress: req.socket.remoteAddress,
    forwardedFor: req.headers["x-forwarded-for"],
  });

  next();
});
app.use("/api", analyseRoute);

app.listen(process.env.PORT, "0.0.0.0");
