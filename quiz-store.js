const Database = require("better-sqlite3");
const path = require("path");
const crypto = require("crypto");
const { builtinQuizzes } = require("./quiz-data");

const db = new Database(path.join(__dirname, "accounts.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

db.exec(`
  CREATE TABLE IF NOT EXISTS quiz (
    id TEXT PRIMARY KEY,
    ownerId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    questions TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_attempt (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    quizId TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'in_progress',
    questionIndex INTEGER NOT NULL DEFAULT 0,
    score INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    wrongAnswers TEXT NOT NULL DEFAULT '[]',
    startedAt TEXT NOT NULL,
    completedAt TEXT,
    UNIQUE (userId, quizId)
  );

  CREATE INDEX IF NOT EXISTS idx_quiz_owner ON quiz(ownerId);
  CREATE INDEX IF NOT EXISTS idx_quiz_attempt_user ON quiz_attempt(userId);
`);

const builtinMap = new Map(builtinQuizzes.map((quiz) => [quiz.id, quiz]));
const builtinList = builtinQuizzes.map((quiz) => ({
  id: quiz.id,
  title: quiz.title,
  questions: quiz.questions,
}));

function nowIso() {
  return new Date().toISOString();
}

function parseAttempt(row) {
  if (!row) return null;
  return {
    quizId: row.quizId,
    status: row.status,
    questionIndex: row.questionIndex,
    score: row.score,
    total: row.total,
    wrongAnswers: JSON.parse(row.wrongAnswers || "[]"),
    startedAt: row.startedAt,
    completedAt: row.completedAt,
  };
}

function publicQuestions(questions) {
  return questions.map(({ correct, ...rest }) => rest);
}

function getCustomQuizRow(quizId) {
  return db.prepare("SELECT * FROM quiz WHERE id = ?").get(quizId) || null;
}

function getAccessibleQuiz(quizId, userId) {
  if (builtinMap.has(quizId)) {
    const quiz = builtinMap.get(quizId);
    return {
      id: quiz.id,
      title: quiz.title,
      questions: quiz.questions,
      isCustom: false,
      ownerId: null,
    };
  }

  const row = getCustomQuizRow(quizId);
  if (!row || row.ownerId !== userId) return null;

  return {
    id: row.id,
    title: row.title,
    questions: JSON.parse(row.questions),
    isCustom: true,
    ownerId: row.ownerId,
  };
}

function getAttemptRow(userId, quizId) {
  return (
    db
      .prepare("SELECT * FROM quiz_attempt WHERE userId = ? AND quizId = ?")
      .get(userId, quizId) || null
  );
}

function listQuizzes(userId) {
  const attemptsByQuiz = new Map();

  if (userId) {
    const rows = db
      .prepare(
        "SELECT quizId, status, questionIndex, score, total, startedAt, completedAt FROM quiz_attempt WHERE userId = ?",
      )
      .all(userId);

    for (const row of rows) {
      attemptsByQuiz.set(row.quizId, parseAttempt(row));
    }
  }

  const quizzes = builtinList.map((quiz) => ({
    id: quiz.id,
    title: quiz.title,
    isCustom: false,
    questionCount: quiz.questions.length,
    attempt: attemptsByQuiz.get(quiz.id) || null,
  }));

  if (userId) {
    const customRows = db
      .prepare(
        "SELECT id, title, questions, createdAt FROM quiz WHERE ownerId = ? ORDER BY createdAt DESC",
      )
      .all(userId);

    for (const row of customRows) {
      const questions = JSON.parse(row.questions);
      quizzes.push({
        id: row.id,
        title: row.title,
        isCustom: true,
        questionCount: questions.length,
        createdAt: row.createdAt,
        attempt: attemptsByQuiz.get(row.id) || null,
      });
    }
  }

  return quizzes;
}

function validateQuestions(rawQuestions) {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { error: "Add at least one question" };
  }

  if (rawQuestions.length > 50) {
    return { error: "A quiz can contain at most 50 questions" };
  }

  const questions = [];

  for (let index = 0; index < rawQuestions.length; index += 1) {
    const raw = rawQuestions[index];
    const number = index + 1;

    if (!raw || typeof raw !== "object") {
      return { error: `Question ${number} is invalid` };
    }

    const question =
      typeof raw.question === "string" ? raw.question.trim() : "";
    if (!question) {
      return { error: `Question ${number} text is required` };
    }
    if (question.length > 500) {
      return { error: `Question ${number} text is too long` };
    }

    if (!Array.isArray(raw.options) || raw.options.length < 2) {
      return { error: `Question ${number} needs at least 2 options` };
    }
    if (raw.options.length > 6) {
      return { error: `Question ${number} can have at most 6 options` };
    }

    const options = [];
    for (const option of raw.options) {
      if (typeof option !== "string") {
        return { error: `Question ${number} has an invalid option` };
      }
      const trimmed = option.trim();
      if (!trimmed) {
        return { error: `All options in question ${number} must be filled` };
      }
      if (trimmed.length > 300) {
        return { error: `An option in question ${number} is too long` };
      }
      options.push(trimmed);
    }

    const correct = raw.correct;
    if (
      !Number.isInteger(correct) ||
      correct < 0 ||
      correct >= options.length
    ) {
      return { error: `Choose the correct answer for question ${number}` };
    }

    const normalized = { question, options, correct };

    if (raw.image !== undefined && raw.image !== null) {
      if (typeof raw.image !== "string") {
        return { error: `Question ${number} image URL is invalid` };
      }
      const image = raw.image.trim();
      if (image) {
        if (image.length > 2000 || !/^https?:\/\//i.test(image)) {
          return {
            error: `Question ${number} image must be a valid http(s) URL`,
          };
        }
        normalized.image = image;
      }
    }

    questions.push(normalized);
  }

  return { questions };
}

function createCustomQuiz(userId, payload) {
  const rawTitle = payload && typeof payload.title === "string" ? payload.title.trim() : "";
  if (!rawTitle) return { error: "Quiz title is required" };
  if (rawTitle.length > 100) return { error: "Quiz title is too long" };

  const validated = validateQuestions(payload && payload.questions);
  if (validated.error) return validated;

  const id = crypto.randomUUID();
  const createdAt = nowIso();

  db.prepare(
    "INSERT INTO quiz (id, ownerId, title, questions, createdAt) VALUES (?, ?, ?, ?, ?)",
  ).run(
    id,
    userId,
    rawTitle,
    JSON.stringify(validated.questions),
    createdAt,
  );

  return {
    quiz: {
      id,
      title: rawTitle,
      isCustom: true,
      questionCount: validated.questions.length,
      createdAt,
    },
  };
}

const startAttemptTransaction = db.transaction((userId, quizId) => {
  const existing = getAttemptRow(userId, quizId);
  if (existing) return existing;

  const id = crypto.randomBytes(16).toString("hex");
  const startedAt = nowIso();
  const quiz = getAccessibleQuiz(quizId, userId);

  db.prepare(
    `INSERT INTO quiz_attempt
      (id, userId, quizId, status, questionIndex, score, total, wrongAnswers, startedAt)
     VALUES (?, ?, ?, 'in_progress', 0, 0, ?, '[]', ?)`,
  ).run(id, userId, quizId, quiz.questions.length, startedAt);

  return getAttemptRow(userId, quizId);
});

function startAttempt(userId, quizId) {
  const quiz = getAccessibleQuiz(quizId, userId);
  if (!quiz) return { status: 404, error: "Quiz not found" };

  const existing = getAttemptRow(userId, quizId);
  if (existing && existing.status === "completed") {
    return {
      status: 409,
      code: "ALREADY_COMPLETED",
      error: "You have already completed this quiz",
      attempt: parseAttempt(existing),
    };
  }

  const attemptRow = existing || startAttemptTransaction(userId, quizId);

  return {
    status: 200,
    quiz: {
      id: quiz.id,
      title: quiz.title,
      questions: publicQuestions(quiz.questions),
    },
    attempt: parseAttempt(attemptRow),
  };
}

const submitAnswerTransaction = db.transaction(
  (userId, quizId, questionIndex, optionIndex) => {
    const quiz = getAccessibleQuiz(quizId, userId);
    if (!quiz) return { status: 404, error: "Quiz not found" };

    const row = getAttemptRow(userId, quizId);
    if (!row) {
      return { status: 409, code: "NOT_STARTED", error: "Quiz attempt has not been started" };
    }
    if (row.status === "completed") {
      return {
        status: 409,
        code: "ALREADY_COMPLETED",
        error: "You have already completed this quiz",
        attempt: parseAttempt(row),
      };
    }
    if (questionIndex !== row.questionIndex) {
      return {
        status: 409,
        code: "OUT_OF_SYNC",
        error: "Question index is out of sync",
        attempt: parseAttempt(row),
      };
    }

    const question = quiz.questions[row.questionIndex];
    if (!question) {
      return { status: 409, code: "OUT_OF_SYNC", error: "Question not found" };
    }

    if (
      !Number.isInteger(optionIndex) ||
      optionIndex < 0 ||
      optionIndex >= question.options.length
    ) {
      return { status: 400, error: "Invalid answer option" };
    }

    const isCorrect = optionIndex === question.correct;
    const score = row.score + (isCorrect ? 1 : 0);
    const wrongAnswers = JSON.parse(row.wrongAnswers || "[]");

    if (!isCorrect) {
      wrongAnswers.push({
        question: question.question,
        chosen: question.options[optionIndex],
        correct: question.options[question.correct],
        image: question.image || null,
      });
    }

    const nextIndex = row.questionIndex + 1;
    const done = nextIndex >= row.total;
    const completedAt = done ? nowIso() : null;

    db.prepare(
      `UPDATE quiz_attempt
       SET status = ?, questionIndex = ?, score = ?, wrongAnswers = ?, completedAt = ?
       WHERE id = ?`,
    ).run(
      done ? "completed" : "in_progress",
      nextIndex,
      score,
      JSON.stringify(wrongAnswers),
      completedAt,
      row.id,
    );

    const updated = getAttemptRow(userId, quizId);

    return {
      status: 200,
      correct: isCorrect,
      correctOptionIndex: question.correct,
      done,
      attempt: parseAttempt(updated),
    };
  },
);

function submitAnswer(userId, quizId, questionIndex, optionIndex) {
  return submitAnswerTransaction(userId, quizId, questionIndex, optionIndex);
}

function getCompletedAttempt(userId, quizId) {
  const quiz = getAccessibleQuiz(quizId, userId);
  if (!quiz) return { status: 404, error: "Quiz not found" };

  const row = getAttemptRow(userId, quizId);
  if (!row || row.status !== "completed") {
    return { status: 404, error: "Completed attempt not found" };
  }

  return {
    status: 200,
    attempt: {
      ...parseAttempt(row),
      quizTitle: quiz.title,
    },
  };
}

function getLatestCompletedAttempt(userId) {
  const row = db
    .prepare(
      `SELECT quiz_attempt.*, quiz.title AS custom_title
       FROM quiz_attempt
       LEFT JOIN quiz ON quiz.id = quiz_attempt.quizId
       WHERE quiz_attempt.userId = ? AND quiz_attempt.status = 'completed'
       ORDER BY quiz_attempt.completedAt DESC
       LIMIT 1`,
    )
    .get(userId);

  if (!row) return { status: 404, error: "Completed attempt not found" };

  const builtin = builtinMap.get(row.quizId);
  return {
    status: 200,
    attempt: {
      ...parseAttempt(row),
      quizTitle: builtin ? builtin.title : row.custom_title || "Custom quiz",
    },
  };
}

module.exports = {
  listQuizzes,
  createCustomQuiz,
  startAttempt,
  submitAnswer,
  getCompletedAttempt,
  getLatestCompletedAttempt,
};
