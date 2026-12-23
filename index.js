const express = require("express");
const cors = require("cors");

const analyseRoute = require("./routes/analyseRoute");

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api", analyseRoute);

app.listen(process.env.PORT);
