document.addEventListener("DOMContentLoaded", () => {
  // 1. БАЗА ДАНИХ (Масив об'єктів)
  const questions = [
    {
      question: "Як оголосити змінну, яку не можна змінювати?",
      answers: ["let", "var", "const", "fixed"],
      correct: 2,
      question2: "Як створити функцiю?",
      answers2: ["def", "var", "let", "func"],
      correct2: 3,
      question3: "Як створити класс?",
      answers3: ["let", "class", "classe", "func"],
      correct3: 1,
    },
  ];

  const text = document.querySelector("#answers-text");
  const container = document.querySelector("#answers-container");

  let questionIndex = 0;
  let score = 0;

  function showQuestion(showQuestion) {}
});
