const reviewList = document.querySelector("#review-list");
const backLink = document.querySelector(".welcome-container > .redirect");

async function loadReview() {
  if (!reviewList) return;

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

  reviewList.innerHTML = "";
  const attempt = data?.attempt;

  if (!res.ok || !attempt) {
    const message = document.createElement("p");
    message.textContent = "No completed quiz found yet.";
    reviewList.appendChild(message);
    return;
  }

  if (backLink && attempt.quizId) {
    backLink.href = `/html/win.html?quiz=${encodeURIComponent(attempt.quizId)}`;
  }

  const wrongAnswers = Array.isArray(attempt.wrongAnswers)
    ? attempt.wrongAnswers
    : [];

  if (wrongAnswers.length === 0) {
    const message = document.createElement("p");
    message.textContent = "You made no mistakes!";
    reviewList.appendChild(message);
    return;
  }

  wrongAnswers.forEach((item) => {
    const card = document.createElement("div");
    card.className = "review-item";

    const title = document.createElement("h3");
    title.className = "review-question";
    title.textContent = item.question;
    card.appendChild(title);

    if (item.image) {
      const image = document.createElement("img");
      image.src = item.image;
      image.alt = "Image shown in the question";
      image.className = "review-image";
      image.style.width = "200px";
      image.style.height = "100px";
      card.appendChild(image);
    }

    const chosen = document.createElement("p");
    chosen.className = "review-answer wrong";
    chosen.textContent = `Your answer: ${item.chosen}`;
    card.appendChild(chosen);

    const correct = document.createElement("p");
    correct.className = "review-answer right";
    correct.textContent = `Correct answer: ${item.correct}`;
    card.appendChild(correct);

    reviewList.appendChild(card);
  });
}

loadReview();
