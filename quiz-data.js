const builtinQuizzes = [
  {
    id: "builtin-capitals",
    title: "Capitals",
    questions: [
      {
        question: "Question: What is the capital of France?",
        options: ["Berlin", "Paris", "Madrid", "Rome"],
        correct: 1,
      },
      {
        question: "Question: What is the capital of Ireland?",
        options: ["Dublin", "Edinburgh", "Lisbon", "Oslo"],
        correct: 0,
      },
      {
        question: "Question: What is the capital of Japan?",
        options: ["Seoul", "Beijing", "Tokyo", "Bangkok"],
        correct: 2,
      },
      {
        question: "Question: What is the capital of Brazil?",
        options: ["Rio de Janeiro", "São Paulo", "Brasília", "Buenos Aires"],
        correct: 2,
      },
      {
        question: "Question: What is the capital of Australia?",
        options: ["Sydney", "Melbourne", "Perth", "Canberra"],
        correct: 3,
      },
      {
        question: "Question: What is the capital of Canada?",
        options: ["Toronto", "Ottawa", "Vancouver", "Montreal"],
        correct: 1,
      },
    ],
  },
  {
    id: "builtin-animals",
    title: "Animals",
    questions: [
      {
        question: "Question: What is the smallest bird in the world?",
        options: [
          "Vervain Hummingbird",
          "Bee Hummingbird",
          "Pale-billed Flowerpecker",
          "Esmeraldas Woodstar",
        ],
        correct: 1,
      },
      {
        question: "Question: What is the smallest fish in the world?",
        options: [
          "Great White Shark",
          "Clownfish",
          "Paedocypris progenetica",
          "Goldfish",
        ],
        correct: 2,
      },
      {
        question: "Question: What is the fastest land animal?",
        options: ["Lion", "Cheetah", "Horse", "Leopard"],
        correct: 1,
      },
      {
        question: "Question: What is the largest mammal in the world?",
        options: [
          "African Elephant",
          "Blue Whale",
          "Giraffe",
          "Hippopotamus",
        ],
        correct: 1,
      },
      {
        question: "Question: Which of these animals cannot jump?",
        options: ["Cat", "Rabbit", "Elephant", "Dog"],
        correct: 2,
      },
      {
        question: "Question: What is the largest bird in the world?",
        options: ["Ostrich", "Eagle", "Emu", "Albatross"],
        correct: 0,
      },
    ],
  },
  {
    id: "builtin-flag",
    title: "Flag",
    questions: [
      {
        question: "Question: What country is this flag from?",
        options: ["Indonesia", "Vatican City", "Cyprus", "Germany"],
        correct: 0,
        image:
          "https://upload.wikimedia.org/wikipedia/commons/9/9f/Flag_of_Indonesia.svg",
      },
      {
        question: "Question: What country is this flag from?",
        options: ["Monaco", "San Marino", "Andorra", "Liechtenstein"],
        correct: 1,
        image:
          "https://upload.wikimedia.org/wikipedia/commons/b/b1/Flag_of_San_Marino.svg",
      },
      {
        question: "Question: What country is this flag from?",
        options: ["China", "South Korea", "Vietnam", "Japan"],
        correct: 3,
        image:
          "https://upload.wikimedia.org/wikipedia/commons/9/9e/Flag_of_Japan.svg",
      },
      {
        question: "Question: What country is this flag from?",
        options: ["Portugal", "Brazil", "Mexico", "Argentina"],
        correct: 1,
        image:
          "https://upload.wikimedia.org/wikipedia/commons/0/05/Flag_of_Brazil.svg",
      },
      {
        question: "Question: What country is this flag from?",
        options: ["Peru", "Canada", "Austria", "Denmark"],
        correct: 1,
        image:
          "https://upload.wikimedia.org/wikipedia/commons/c/cf/Flag_of_Canada.svg",
      },
      {
        question: "Question: What country is this flag from?",
        options: ["Austria", "Denmark", "Switzerland", "Norway"],
        correct: 2,
        image:
          "https://upload.wikimedia.org/wikipedia/commons/f/f3/Flag_of_Switzerland.svg",
      },
      {
        question: "Question: What country is this flag from?",
        options: ["Ireland", "Italy", "Mexico", "Hungary"],
        correct: 1,
        image:
          "https://upload.wikimedia.org/wikipedia/commons/0/03/Flag_of_Italy.svg",
      },
    ],
  },
];

module.exports = { builtinQuizzes };
