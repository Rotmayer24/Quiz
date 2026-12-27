const quizList = document.querySelector("#quiz-list");
const questionElement = document.querySelector("#question");
const answersContainer = document.querySelector(".answers");

async function apiRequest(url, { method = "GET", body } = {}) {
  const res = await fetch(url, {
    method,
    credentials: "include",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  return { ok: res.ok, status: res.status, data };
}

function showHomeMessage(text) {
  if (!quizList) return;
  quizList.innerHTML = "";
  const message = document.createElement("p");
  message.className = "errors quiz-status-message";
  message.textContent = text;
  quizList.appendChild(message);
}

function createQuizButton({ title, meta, badge, onClick, completed }) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme" + (completed ? " is-completed" : "");

  const titleEl = document.createElement("span");
  titleEl.className = "theme-title";
  titleEl.textContent = title;
  button.appendChild(titleEl);

  if (badge) {
    const badgeEl = document.createElement("span");
    badgeEl.className = "theme-badge";
    badgeEl.textContent = badge;
    button.appendChild(badgeEl);
  }

  if (meta) {
    const metaEl = document.createElement("span");
    metaEl.className = "theme-meta";
    metaEl.textContent = meta;
    button.appendChild(metaEl);
  }

  button.addEventListener("click", onClick);
  return button;
}

function attemptLabel(attempt, questionCount) {
  if (!attempt) return `Not started · ${questionCount} questions`;
  if (attempt.status === "completed") {
    return `Completed · ${attempt.score}/${attempt.total}`;
  }
  return `In progress · question ${Math.min(attempt.questionIndex + 1, attempt.total)}/${attempt.total}`;
}

async function initHome() {
  if (!quizList) return;

  quizList.innerHTML = "";
  const loading = document.createElement("p");
  loading.className = "theme-meta";
  loading.textContent = "Loading quizzes...";
  quizList.appendChild(loading);

  const { ok, data } = await apiRequest("/api/quizzes");
  if (!ok || !data) {
    showHomeMessage("Unable to load quizzes. Please try again later.");
    return;
  }

  quizList.innerHTML = "";

  const quizzes = Array.isArray(data.quizzes) ? data.quizzes : [];
  for (const quiz of quizzes) {
    const completed = quiz.attempt?.status === "completed";
    const meta = attemptLabel(quiz.attempt, quiz.questionCount);

    const button = createQuizButton({
      title: quiz.title,
      meta,
      badge: quiz.isCustom ? "Only you" : null,
      completed,
      onClick: () => {
        const target = completed
          ? `/html/win.html?quiz=${encodeURIComponent(quiz.id)}`
          : `/html/quiz1.html?quiz=${encodeURIComponent(quiz.id)}`;
        window.location.href = target;
      },
    });

    quizList.appendChild(button);
  }

  const createButton = createQuizButton({
    title: "Create your own Quiz",
    meta: data.authenticated
      ? "Only you will see and play it"
      : "Log in to create your own",
    badge: "Create",
    onClick: () => {
      window.location.href = data.authenticated
        ? "/html/createquiz.html"
        : "/html/login.html";
    },
  });
  createButton.classList.add("theme-create");
  quizList.appendChild(createButton);

  if (!data.authenticated) {
    const note = document.createElement("p");
    note.className = "theme-meta quiz-note";
    note.textContent = "Log in or register to take quizzes and keep your own results.";
    quizList.appendChild(note);
  }
}

let activeQuiz = null;

function showQuizError(message) {
  if (!questionElement || !answersContainer) return;
  questionElement.textContent = message;
  answersContainer.innerHTML = "";
}

function renderQuestion() {
  if (!questionElement || !answersContainer || !activeQuiz) return;

  const { questions, attempt } = activeQuiz;
  const index = attempt.questionIndex;
  const quiz = questions[index];

  if (!quiz) {
    window.location.href = `/html/win.html?quiz=${encodeURIComponent(activeQuiz.id)}`;
    return;
  }

  questionElement.textContent = `${quiz.question} (${index + 1}/${questions.length})`;

  document.querySelectorAll(".quiz-image").forEach((img) => img.remove());
  answersContainer.innerHTML = "";

  if (quiz.image) {
    const image = document.createElement("img");
    image.src = quiz.image;
    image.alt = "Image shown in the question";
    image.className = "center quiz-image";
    answersContainer.before(image);
  }

  quiz.options.forEach((option, optionIndex) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "answer";
    button.textContent = option;
    button.addEventListener(
      "click",
      () => {
        submitAnswer(optionIndex);
      },
      { once: true },
    );
    answersContainer.appendChild(button);
  });
}

async function submitAnswer(optionIndex) {
  if (!activeQuiz) return;

  const buttons = answersContainer.querySelectorAll("button");
  buttons.forEach((button) => {
    button.disabled = true;
  });

  const questionIndex = activeQuiz.attempt.questionIndex;
  const { ok, status, data } = await apiRequest(
    `/api/quizzes/${encodeURIComponent(activeQuiz.id)}/answer`,
    {
      method: "POST",
      body: { questionIndex, optionIndex },
    },
  );

  if (status === 401) {
    window.location.href = "/html/login.html";
    return;
  }

  if (!ok || !data) {
    if (data?.attempt) {
      activeQuiz.attempt = data.attempt;
    }
    if (data?.code === "ALREADY_COMPLETED") {
      window.location.href = `/html/win.html?quiz=${encodeURIComponent(activeQuiz.id)}`;
      return;
    }
    const retry = await apiRequest(
      `/api/quizzes/${encodeURIComponent(activeQuiz.id)}/start`,
      { method: "POST" },
    );
    if (retry.status === 401) {
      window.location.href = "/html/login.html";
      return;
    }
    if (retry.status === 409 && retry.data?.code === "ALREADY_COMPLETED") {
      window.location.href = `/html/win.html?quiz=${encodeURIComponent(activeQuiz.id)}`;
      return;
    }
    if (retry.ok && retry.data?.quiz && retry.data?.attempt) {
      activeQuiz.questions = retry.data.quiz.questions;
      activeQuiz.attempt = retry.data.attempt;
      renderQuestion();
    } else {
      showQuizError(data?.error || "Unable to submit answer");
    }
    return;
  }

  activeQuiz.attempt = data.attempt;

  if (data.done) {
    window.location.href = `/html/win.html?quiz=${encodeURIComponent(activeQuiz.id)}`;
    return;
  }

  renderQuestion();
}

async function initQuiz() {
  if (!questionElement || !answersContainer) return;

  const quizId = new URLSearchParams(window.location.search).get("quiz");
  if (!quizId) {
    window.location.href = "/";
    return;
  }

  showQuizError("Loading quiz...");

  const { ok, status, data } = await apiRequest(
    `/api/quizzes/${encodeURIComponent(quizId)}/start`,
    { method: "POST" },
  );

  if (status === 401) {
    window.location.href = "/html/login.html";
    return;
  }

  if (status === 409 && data?.code === "ALREADY_COMPLETED") {
    window.location.href = `/html/win.html?quiz=${encodeURIComponent(quizId)}`;
    return;
  }

  if (!ok || !data?.quiz || !data?.attempt) {
    showQuizError(data?.error || "Unable to start this quiz");
    return;
  }

  if (data.attempt.status === "completed") {
    window.location.href = `/html/win.html?quiz=${encodeURIComponent(quizId)}`;
    return;
  }

  activeQuiz = {
    id: quizId,
    title: data.quiz.title,
    questions: data.quiz.questions,
    attempt: data.attempt,
  };

  renderQuestion();
}

if (quizList) {
  initHome();
}

if (questionElement && answersContainer) {
  initQuiz();
}
