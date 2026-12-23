const express = require("express");
const cors = require("cors");

const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("./swagger.json");

const analyseRoute = require("./routes/analyseRoute");

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api", analyseRoute);

app.listen(process.env.PORT, "0.0.0.0");
