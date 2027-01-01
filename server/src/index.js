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

// A page to check that the server is up. It does not touch MongoDB.
app.get("/", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rivkit server</title></head>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem">
<h1>Rivkit server is running</h1>
<p>Server time: ${new Date().toISOString()}</p>
<p><a href="/dashboard">Open the dashboard</a></p>
</body></html>`);
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).send("Server error");
});

const server = http.createServer(app);
attachListen(server);
// Vercel serves the exported server itself (including WebSocket upgrades), so only listen elsewhere.
if (!process.env.VERCEL)
  server.listen(PORT, () => console.log(`Agent server on http://localhost:${PORT}/act, dashboard on http://localhost:${PORT}/dashboard`));

export default server;
