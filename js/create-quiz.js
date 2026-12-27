const form = document.querySelector("#create-quiz-form");
const titleInput = document.querySelector("#quiz-title");
const questionsContainer = document.querySelector("#questions-container");
const addButton = document.querySelector("#add-question");
const saveButton = document.querySelector("#save-quiz");
const message = document.querySelector("#message");

const OPTIONS_PER_QUESTION = 4;
let questionCounter = 0;

function setMessage(text) {
  if (message) message.textContent = text || "";
}

function updateQuestionNumbers() {
  const blocks = [...questionsContainer.querySelectorAll(".quiz-question-block")];
  blocks.forEach((block, index) => {
    const title = block.querySelector(".quiz-question-title");
    if (title) title.textContent = `Question ${index + 1}`;
  });
}

function updateRemoveButtons() {
  const blocks = [...questionsContainer.querySelectorAll(".quiz-question-block")];
  blocks.forEach((block) => {
    const removeButton = block.querySelector(".remove-question");
    if (removeButton) removeButton.disabled = blocks.length <= 1;
  });
}

function addQuestionBlock() {
  questionCounter += 1;
  const id = questionCounter;

  const block = document.createElement("fieldset");
  block.className = "quiz-question-block";

  const header = document.createElement("div");
  header.className = "quiz-question-header";

  const title = document.createElement("div");
  title.className = "quiz-question-title";
  title.textContent = "Question";
  header.appendChild(title);

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "remove-question";
  removeButton.textContent = "Remove";
  removeButton.addEventListener("click", () => {
    if (questionsContainer.querySelectorAll(".quiz-question-block").length <= 1) {
      return;
    }
    block.remove();
    updateQuestionNumbers();
    updateRemoveButtons();
  });
  header.appendChild(removeButton);
  block.appendChild(header);

  const questionLabel = document.createElement("label");
  questionLabel.htmlFor = `question-text-${id}`;
  questionLabel.textContent = "Question text";
  block.appendChild(questionLabel);

  const questionInput = document.createElement("input");
  questionInput.type = "text";
  questionInput.id = `question-text-${id}`;
  questionInput.className = "question-text";
  questionInput.maxLength = 500;
  questionInput.placeholder = "What is ...?";
  questionInput.setAttribute("aria-label", "Question text");
  block.appendChild(questionInput);

  for (let optionIndex = 0; optionIndex < OPTIONS_PER_QUESTION; optionIndex += 1) {
    const row = document.createElement("div");
    row.className = "option-row";

    const optionInput = document.createElement("input");
    optionInput.type = "text";
    optionInput.className = "option-text";
    optionInput.maxLength = 300;
    optionInput.placeholder = `Option ${optionIndex + 1}`;
    optionInput.setAttribute(
      "aria-label",
      `Question ${id} option ${optionIndex + 1}`,
    );
    row.appendChild(optionInput);

    const correctLabel = document.createElement("label");
    correctLabel.className = "correct-choice";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = `correct-${id}`;
    radio.value = String(optionIndex);
    correctLabel.appendChild(radio);
    correctLabel.append(" Correct");

    row.appendChild(correctLabel);
    block.appendChild(row);
  }

  const imageLabel = document.createElement("label");
  imageLabel.htmlFor = `question-image-${id}`;
  imageLabel.textContent = "Image URL (optional)";
  block.appendChild(imageLabel);

  const imageInput = document.createElement("input");
  imageInput.type = "text";
  imageInput.id = `question-image-${id}`;
  imageInput.className = "question-image";
  imageInput.maxLength = 2000;
  imageInput.placeholder = "https://example.com/image.png";
  block.appendChild(imageInput);

  questionsContainer.appendChild(block);
  updateQuestionNumbers();
  updateRemoveButtons();
}

function collectQuestions() {
  const blocks = [...questionsContainer.querySelectorAll(".quiz-question-block")];
  const questions = [];

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const number = index + 1;

    const question = block.querySelector(".question-text").value.trim();
    if (!question) {
      throw new Error(`Question ${number}: enter the question text`);
    }

    const options = [...block.querySelectorAll(".option-text")].map((input) =>
      input.value.trim(),
    );
    if (options.some((option) => !option)) {
      throw new Error(`Question ${number}: fill in all ${OPTIONS_PER_QUESTION} options`);
    }
    if (new Set(options).size !== options.length) {
      throw new Error(`Question ${number}: options must be different`);
    }

    const checked = block.querySelector('input[type="radio"]:checked');
    if (!checked) {
      throw new Error(`Question ${number}: choose the correct option`);
    }

    const image = block.querySelector(".question-image").value.trim();
    if (image && !/^https?:\/\//i.test(image)) {
      throw new Error(`Question ${number}: image URL must start with http:// or https://`);
    }

    const item = {
      question,
      options,
      correct: Number(checked.value),
    };
    if (image) item.image = image;
    questions.push(item);
  }

  return questions;
}

async function checkAuth() {
  try {
    const res = await fetch("/api/auth/get-session", { credentials: "include" });
    const data = await res.json().catch(() => null);
    if (!data?.user) {
      window.location.href = "/html/login.html";
    }
  } catch {
    window.location.href = "/html/login.html";
  }
}

if (addButton) {
  addButton.addEventListener("click", () => {
    setMessage("");
    addQuestionBlock();
  });
}

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setMessage("");

    const title = titleInput.value.trim();
    if (!title) {
      setMessage("Enter a title for your quiz");
      titleInput.focus();
      return;
    }

    let questions;
    try {
      questions = collectQuestions();
    } catch (error) {
      setMessage(error.message);
      return;
    }

    saveButton.disabled = true;

    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, questions }),
      });

      if (res.status === 401) {
        window.location.href = "/html/login.html";
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Unable to save quiz");
      }

      window.location.href = "/";
    } catch (error) {
      setMessage(error.message || "Unable to save quiz");
    } finally {
      saveButton.disabled = false;
    }
  });
}

addQuestionBlock();
checkAuth();
