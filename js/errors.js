const restart = document.querySelector("#restart");
const errorsContainer = document.querySelector(".errors");
const reviewLink = document.querySelector(".welcome-container > .redirect");

function clearLegacyQuizStorage() {
  ["theme", "questionIndex", "score", "total", "wrongAnswers"].forEach((key) => {
    localStorage.removeItem(key);
  });
}

async function loadResult() {
  const quizId = new URLSearchParams(window.location.search).get("quiz");
  const url = quizId
    ? `/api/quizzes/${encodeURIComponent(quizId)}/attempt`
    : "/api/attempts/latest";

  const res = await fetch(url, { credentials: "include" });

  if (res.status === 401) {
    window.location.href = "/html/login.html";
    return;
  }

  const data = await res.json().catch(() => null);

  if (!res.ok || !data?.attempt) {
    if (errorsContainer) {
      errorsContainer.textContent = "No completed quiz found yet.";
    }
    if (reviewLink) reviewLink.hidden = true;
    return;
  }

  const { score, total, quizId: attemptQuizId } = data.attempt;
  const totalErrors = total - score;

  if (errorsContainer) {
    errorsContainer.textContent = `Your Errors: ${totalErrors} | Correct Answers: ${score}/${total}`;
  }

  if (reviewLink && attemptQuizId) {
    reviewLink.href = `/html/review.html?quiz=${encodeURIComponent(attemptQuizId)}`;
  }
}

if (restart) {
  restart.addEventListener("click", () => {
    clearLegacyQuizStorage();
    window.location.href = "/";
  });
}

loadResult();
