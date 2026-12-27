const { fromNodeHeaders } = require("better-auth/node");
const { auth } = require("./auth.js");
const store = require("./quiz-store.js");

async function getSessionUser(req) {
  if (!req.headers || !req.headers.cookie) return null;
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    return session?.user ?? null;
  } catch (error) {
    console.error("Session lookup failed:", error.message);
    return null;
  }
}

function asyncRoute(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      console.error("Quiz API error:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: "Internal server error" });
      }
    }
  };
}

function requireUser(user, res) {
  if (!user) {
    res.status(401).json({ error: "You must be logged in" });
    return false;
  }
  return true;
}

function registerQuizRoutes(app) {
  app.get(
    "/api/quizzes",
    asyncRoute(async (req, res) => {
      const user = await getSessionUser(req);
      res.json({
        authenticated: Boolean(user),
        quizzes: store.listQuizzes(user ? user.id : null),
      });
    }),
  );

  app.post(
    "/api/quizzes",
    asyncRoute(async (req, res) => {
      const user = await getSessionUser(req);
      if (!requireUser(user, res)) return;

      const result = store.createCustomQuiz(user.id, req.body);
      if (result.error) {
        res.status(400).json({ error: result.error });
        return;
      }

      res.status(201).json(result);
    }),
  );

  app.post(
    "/api/quizzes/:id/start",
    asyncRoute(async (req, res) => {
      const user = await getSessionUser(req);
      if (!requireUser(user, res)) return;

      const result = store.startAttempt(user.id, req.params.id);
      if (result.error) {
        res.status(result.status).json({
          code: result.code,
          error: result.error,
          attempt: result.attempt,
        });
        return;
      }

      res.json(result);
    }),
  );

  app.post(
    "/api/quizzes/:id/answer",
    asyncRoute(async (req, res) => {
      const user = await getSessionUser(req);
      if (!requireUser(user, res)) return;

      const { questionIndex, optionIndex } = req.body || {};
      const result = store.submitAnswer(
        user.id,
        req.params.id,
        questionIndex,
        optionIndex,
      );

      if (result.error) {
        res.status(result.status).json({
          code: result.code,
          error: result.error,
          attempt: result.attempt,
        });
        return;
      }

      res.json(result);
    }),
  );

  app.get(
    "/api/quizzes/:id/attempt",
    asyncRoute(async (req, res) => {
      const user = await getSessionUser(req);
      if (!requireUser(user, res)) return;

      const result = store.getCompletedAttempt(user.id, req.params.id);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json(result);
    }),
  );

  app.get(
    "/api/attempts/latest",
    asyncRoute(async (req, res) => {
      const user = await getSessionUser(req);
      if (!requireUser(user, res)) return;

      const result = store.getLatestCompletedAttempt(user.id);
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      res.json(result);
    }),
  );
}

module.exports = { registerQuizRoutes };
