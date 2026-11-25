"use strict";

(() => {
  const quizSets = window.DAILY_QUIZ_SETS;
  const app = document.querySelector("#quiz-app");
  const dateLabel = document.querySelector("#quiz-date");
  const storageNotice = document.querySelector("#storage-notice");

  if (!Array.isArray(quizSets) || quizSets.length === 0 || !app) {
    app.textContent = "The quiz could not be loaded. Please refresh the page.";
    return;
  }

  const today = new Date();
  const dateKey = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")
  ].join("-");
  const dayNumber = Math.floor(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000
  );
  const quiz = quizSets[((dayNumber % quizSets.length) + quizSets.length) % quizSets.length];
  const storageKey = `daily-quiz:${dateKey}:${quiz.id}`;

  dateLabel.textContent = today.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });

  let state = {
    answers: Array(quiz.questions.length).fill(null),
    currentIndex: 0,
    completed: false
  };
  let storageAvailable = true;

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (
        Array.isArray(parsed.answers) &&
        parsed.answers.length === quiz.questions.length &&
        parsed.answers.every((answer, index) =>
          answer === null ||
          (Number.isInteger(answer) &&
            answer >= 0 &&
            answer < quiz.questions[index].choices.length)
        ) &&
        Number.isInteger(parsed.currentIndex) &&
        parsed.currentIndex >= 0 &&
        parsed.currentIndex < quiz.questions.length &&
        typeof parsed.completed === "boolean"
      ) {
        state = parsed;
      }
    }
  } catch (error) {
    storageAvailable = false;
    storageNotice.hidden = false;
  }

  function saveState() {
    if (!storageAvailable) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      storageAvailable = false;
      storageNotice.hidden = false;
    }
  }

  function render() {
    app.replaceChildren();

    if (state.completed) {
      renderResults();
      return;
    }

    const question = quiz.questions[state.currentIndex];
    const questionNumber = state.currentIndex + 1;
    const progress = document.createElement("div");
    progress.className = "progress";
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-label", "Quiz progress");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", String(quiz.questions.length));
    progress.setAttribute("aria-valuenow", String(questionNumber - 1));

    const progressText = document.createElement("span");
    progressText.textContent = `Question ${questionNumber} of ${quiz.questions.length}`;
    const progressTrack = document.createElement("div");
    progressTrack.className = "progress-track";
    const progressFill = document.createElement("div");
    progressFill.className = "progress-fill";
    progressFill.style.width = `${((questionNumber - 1) / quiz.questions.length) * 100}%`;
    progressTrack.append(progressFill);
    progress.append(progressText, progressTrack);

    const heading = document.createElement("h2");
    heading.id = "question-text";
    heading.textContent = question.text;

    const choices = document.createElement("div");
    choices.className = "choices";
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-labelledby", "question-text");

    const selectedAnswer = state.answers[state.currentIndex];
    question.choices.forEach((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice";
      button.textContent = choice;
      button.disabled = selectedAnswer !== null;

      if (selectedAnswer !== null && index === question.correctAnswer) {
        button.classList.add("correct");
      } else if (selectedAnswer === index) {
        button.classList.add("incorrect");
      }
      button.addEventListener("click", () => selectAnswer(index));
      choices.append(button);
    });

    const feedback = document.createElement("p");
    feedback.className = "feedback";
    feedback.setAttribute("aria-live", "polite");
    if (selectedAnswer !== null) {
      feedback.textContent =
        selectedAnswer === question.correctAnswer
          ? "Correct!"
          : `Not quite. The correct answer is ${question.choices[question.correctAnswer]}.`;
      feedback.classList.add(
        selectedAnswer === question.correctAnswer ? "feedback-correct" : "feedback-incorrect"
      );
    }

    const nextButton = document.createElement("button");
    nextButton.type = "button";
    nextButton.className = "primary-button";
    nextButton.textContent =
      state.currentIndex === quiz.questions.length - 1 ? "See your results" : "Next question";
    nextButton.hidden = selectedAnswer === null;
    nextButton.addEventListener("click", goToNextQuestion);

    app.append(progress, heading, choices, feedback, nextButton);
  }

  function selectAnswer(answerIndex) {
    if (state.answers[state.currentIndex] !== null) return;
    state.answers[state.currentIndex] = answerIndex;
    saveState();
    render();
  }

  function goToNextQuestion() {
    if (state.answers[state.currentIndex] === null) return;
    if (state.currentIndex === quiz.questions.length - 1) {
      state.completed = true;
    } else {
      state.currentIndex += 1;
    }
    saveState();
    render();
  }

  function renderResults() {
    const score = state.answers.reduce(
      (total, answer, index) => total + (answer === quiz.questions[index].correctAnswer ? 1 : 0),
      0
    );
    const heading = document.createElement("h2");
    heading.textContent = "That’s today’s quiz!";
    const scoreText = document.createElement("p");
    scoreText.className = "score";
    scoreText.textContent = `You got ${score} out of ${quiz.questions.length} correct.`;
    const detail = document.createElement("p");
    detail.className = "result-detail";
    detail.textContent =
      score === quiz.questions.length
        ? "Perfect score. Excellent work!"
        : "Come back tomorrow for a new daily quiz.";
    app.append(heading, scoreText, detail);
  }

  render();
})();
