// Entry point: puts the parts together.
//   core/       the agent: POST /act, settings from MongoDB, the database connection
//   logging/    request logs in MongoDB
//   dashboard/  /dashboard: login, logs, settings
import express from "express";
import { act } from "./core/act.js";
import { dashboard } from "./dashboard/routes.js";

const { PORT = 8765 } = process.env;

const app = express();
app.set("trust proxy", true);
app.use(act);
app.use("/dashboard", dashboard);

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).send("Server error");
});

app.listen(PORT, () => console.log(`Agent server on http://localhost:${PORT}/act, dashboard on http://localhost:${PORT}/dashboard`));
