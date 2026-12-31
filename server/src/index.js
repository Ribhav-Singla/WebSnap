// Entry point: puts the parts together.
//   voice/      WebSocket /listen (speech to text) and POST /speak (text to speech), through Bakbak
//   core/       the agent: POST /act, settings from MongoDB, the database connection
//   logging/    request logs in MongoDB
//   dashboard/  /dashboard: login, logs, settings
import http from "node:http";
import express from "express";
import { act } from "./core/act.js";
import { speak } from "./voice/speak.js";
import { attachListen } from "./voice/listen.js";
import { dashboard } from "./dashboard/routes.js";

const { PORT = 8765 } = process.env;

const app = express();
app.set("trust proxy", true);
app.use(act);
app.use(speak);
app.use("/dashboard", dashboard);

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).send("Server error");
});

const server = http.createServer(app);
attachListen(server);
server.listen(PORT, () => console.log(`Agent server on http://localhost:${PORT}/act, dashboard on http://localhost:${PORT}/dashboard`));

export default server; // Vercel serves this, including WebSocket upgrades
