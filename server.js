const express = require("express");
const path = require("path");
const setupAdmin = require("./admin");
const { toNodeHandler } = require("better-auth/node");
const { auth } = require("./auth.js");
const { registerQuizRoutes } = require("./quiz-api.js");
require("dotenv").config();

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is missing");
}

if (!process.env.BETTER_AUTH_SECRET) {
  throw new Error("BETTER_AUTH_SECRET is missing");
}

if (process.env.BETTER_AUTH_SECRET.length < 32) {
  throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");
}

const app = express();
const PORT = Number(process.env.PORT) || 8000;

app.all("/api/auth/{*any}", toNodeHandler(auth));

app.use(express.json({ limit: "64kb" }));
registerQuizRoutes(app);

app.use((err, req, res, next) => {
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: "Invalid JSON body" });
    return;
  }
  next(err);
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

app.use("/html", express.static(path.join(__dirname, "html"), { dotfiles: "ignore" }));
app.use("/js", express.static(path.join(__dirname, "js"), { dotfiles: "ignore" }));

async function start() {
  try {
    await setupAdmin(app);

    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
      console.log(`AdminJS: http://localhost:${PORT}/admin`);
    });
  } catch (error) {
    console.error("Startup error:", error);
    process.exit(1);
  }
}

start();
