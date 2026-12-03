"use strict";

(() => {
  const elements = {
    home: document.querySelector("#home-screen"),
    quiz: document.querySelector("#quiz-screen"),
    results: document.querySelector("#results-screen"),
    start: document.querySelector("#start-quiz-button"),
    returnHome: document.querySelector("#return-home-button"),
    question: document.querySelector("#question-text"),
    category: document.querySelector("#question-category"),
    difficulty: document.querySelector("#question-difficulty"),
    questionNumber: document.querySelector("#question-number"),
    progressText: document.querySelector("#question-progress-text"),
    progressBar: document.querySelector("#question-progress-bar"),
    progressTrack: document.querySelector(".quiz-progress-track"),
    answers: [...document.querySelectorAll(".answer-button")],
    score: document.querySelector("#quiz-score-value"),
    homeProgress: document.querySelector("#daily-progress-value"),
    homeProgressBar: document.querySelector("#daily-progress-bar"),
    homeProgressTrack: document.querySelector(".quiz-preview [role='progressbar']"),
    streak: document.querySelector("#streak-value"),
    resultsTitle: document.querySelector("#results-title"),
    resultsSummary: document.querySelector("#results-summary"),
    finalScore: document.querySelector("#final-score"),
    correctCount: document.querySelector("#correct-answer-count"),
    accuracy: document.querySelector("#accuracy-value"),
    resultStreak: document.querySelector("#streak-result-value")
  };

  const date = new Date();
  const dateKey = date.toISOString().slice(0, 10);
  const dayNumber = Math.floor(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  ) / 86400000);
  const streakStorageKey = "daily-quiz:streak";
  const notice = message => {
    console.error(`[Daily Quiz] ${message}`);
    const target = elements.home || document.body;
    const error = document.createElement("p");
    error.className = "quiz-error";
    error.setAttribute("role", "alert");
    error.textContent = message;
    target.prepend(error);
  };

  function isValidSet(set) {
    return Boolean(
      set &&
      typeof set.id === "string" &&
      set.id.length > 0 &&
      Array.isArray(set.questions) &&
      set.questions.length > 0 &&
      set.questions.every(question =>
        question &&
        typeof question.text === "string" &&
        question.text.trim().length > 0 &&
        Array.isArray(question.choices) &&
        question.choices.length === 4 &&
        question.choices.every(choice => typeof choice === "string") &&
        Number.isInteger(question.correctAnswer) &&
        question.correctAnswer >= 0 &&
        question.correctAnswer < question.choices.length
      )
    );
  }

  const allSets = window.DAILY_QUIZ_SETS;
  if (!Array.isArray(allSets)) {
    notice("Today's quiz could not be loaded. Please refresh the page.");
    return;
  }

  const validSets = allSets.filter(isValidSet);
  if (validSets.length !== allSets.length) {
    console.warn("[Daily Quiz] Invalid quiz data was skipped.");
  }
  if (validSets.length === 0) {
    notice("Today's quiz has no valid questions. Please try again later.");
    return;
  }

  const quiz = validSets[dayNumber % validSets.length];
  if (
    !elements.home || !elements.quiz || !elements.results ||
    !elements.start || !elements.returnHome || !elements.question ||
    !elements.questionNumber || !elements.progressBar ||
    elements.answers.length !== 4
  ) {
    notice("The quiz page is missing required elements. Please check the page setup.");
    return;
  }

  const stateStorageKey = `daily-quiz:${dateKey}:${quiz.id}`;
  let state = {
    answers: Array(quiz.questions.length).fill(null),
    currentIndex: 0,
    completed: false
  };
  let streak = readStreak();
  let advanceTimer = null;

  function readStreak() {
    try {
      const saved = JSON.parse(localStorage.getItem(streakStorageKey) || "null");
      if (
        saved &&
        Number.isInteger(saved.count) && saved.count >= 0 &&
        typeof saved.lastCompletedDate === "string"
      ) {
        return saved;
      }
    } catch (error) {
      console.warn("[Daily Quiz] Streak data could not be read.", error);
    }
    return { count: 0, lastCompletedDate: "" };
  }

  function loadSavedState() {
    try {
      const saved = JSON.parse(localStorage.getItem(stateStorageKey) || "null");
      const validAnswers = saved &&
        Array.isArray(saved.answers) &&
        saved.answers.length === quiz.questions.length &&
        saved.answers.every((answer, index) =>
          answer === null ||
          (Number.isInteger(answer) &&
            answer >= 0 &&
            answer < quiz.questions[index].choices.length)
        );
      if (
        validAnswers &&
        Number.isInteger(saved.currentIndex) &&
        saved.currentIndex >= 0 &&
        saved.currentIndex < quiz.questions.length &&
        typeof saved.completed === "boolean"
      ) {
        state = saved;
      }
    } catch (error) {
      console.warn("[Daily Quiz] Saved quiz progress could not be read.", error);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(stateStorageKey, JSON.stringify(state));
    } catch (error) {
      console.warn("[Daily Quiz] Quiz progress could not be saved.", error);
    }
  }

  function setScreen(screen) {
    elements.home.hidden = screen !== "home";
    elements.quiz.hidden = screen !== "quiz";
    elements.results.hidden = screen !== "results";
  }

  function renderHome() {
    const answered = state.completed
      ? quiz.questions.length
      : state.answers.filter(answer => answer !== null).length;
    if (elements.homeProgress) elements.homeProgress.textContent = String(answered);
    if (elements.homeProgressBar) {
      elements.homeProgressBar.style.width = `${(answered / quiz.questions.length) * 100}%`;
    }
    if (elements.homeProgressTrack) {
      elements.homeProgressTrack.setAttribute("aria-valuemax", String(quiz.questions.length));
      elements.homeProgressTrack.setAttribute("aria-valuenow", String(answered));
    }
    if (elements.streak) elements.streak.textContent = String(streak.count);
    elements.start.textContent = state.completed
      ? "View today's results"
      : "Start today's quiz";
  }

  function renderQuestion() {
    const question = quiz.questions[state.currentIndex];
    const number = state.currentIndex + 1;
    const selected = state.answers[state.currentIndex];
    elements.question.textContent = question.text;
    if (elements.category) {
      elements.category.textContent =
        typeof question.category === "string" ? question.category : "Daily challenge";
    }
    if (elements.difficulty) {
      const level = Number(question.difficulty);
      elements.difficulty.textContent = Number.isFinite(level)
        ? level <= 3 ? "Easy" : level <= 7 ? "Medium" : "Hard"
        : "Daily challenge";
    }
    elements.questionNumber.textContent = String(number);
    if (elements.progressText) {
      elements.progressText.replaceChildren(
        document.createTextNode("Question "),
        elements.questionNumber,
        document.createTextNode(` of ${quiz.questions.length}`)
      );
    }
    const percent = (number / quiz.questions.length) * 100;
    elements.progressBar.style.width = `${percent}%`;
    if (elements.progressTrack) {
      elements.progressTrack.setAttribute("aria-valuemax", String(quiz.questions.length));
      elements.progressTrack.setAttribute("aria-valuenow", String(number));
    }

    elements.answers.forEach((button, index) => {
      const text = button.querySelector(".answer-text");
      if (text) text.textContent = question.choices[index];
      button.dataset.answerIndex = String(index);
      button.disabled = selected !== null;
      button.classList.toggle("correct", selected !== null && index === question.correctAnswer);
      button.classList.toggle("incorrect", selected === index && selected !== question.correctAnswer);
      button.setAttribute("aria-pressed", String(selected === index));
    });

    const correct = state.answers.reduce(
      (count, answer, index) =>
        count + (answer !== null && answer === quiz.questions[index].correctAnswer ? 1 : 0),
      0
    );
    if (elements.score) {
      elements.score.textContent = String(Math.round((correct / quiz.questions.length) * 100));
    }
    renderHome();

    if (selected !== null) scheduleAdvance();
  }

  function scheduleAdvance() {
    if (advanceTimer !== null) return;
    advanceTimer = window.setTimeout(() => {
      advanceTimer = null;
      if (state.currentIndex === quiz.questions.length - 1) {
        completeQuiz();
      } else {
        state.currentIndex += 1;
        saveState();
        renderQuestion();
      }
    }, 850);
  }

  function selectAnswer(index) {
    if (
      state.completed ||
      state.answers[state.currentIndex] !== null ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= quiz.questions[state.currentIndex].choices.length
    ) return;
    state.answers[state.currentIndex] = index;
    saveState();
    renderQuestion();
  }

  function completeQuiz() {
    state.completed = true;
    if (streak.lastCompletedDate !== dateKey) {
      const yesterday = new Date(`${dateKey}T00:00:00Z`);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      const yesterdayKey = yesterday.toISOString().slice(0, 10);
      streak = {
        count: streak.lastCompletedDate === yesterdayKey ? streak.count + 1 : 1,
        lastCompletedDate: dateKey
      };
      try {
        localStorage.setItem(streakStorageKey, JSON.stringify(streak));
      } catch (error) {
        console.warn("[Daily Quiz] Streak could not be saved.", error);
      }
    }
    saveState();
    renderResults();
  }

  function renderResults() {
    const correct = state.answers.reduce(
      (count, answer, index) =>
        count + (answer === quiz.questions[index].correctAnswer ? 1 : 0),
      0
    );
    const incorrect = quiz.questions.length - correct;
    const score = Math.round((correct / quiz.questions.length) * 100);
    if (elements.resultsTitle) elements.resultsTitle.textContent = "Today's results";
    if (elements.resultsSummary) {
      elements.resultsSummary.textContent =
        `You completed today's ${quiz.questions.length}-question challenge: ` +
        `${correct} correct and ${incorrect} incorrect.`;
    }
    if (elements.finalScore) elements.finalScore.textContent = String(score);
    if (elements.correctCount) elements.correctCount.textContent = String(correct);
    if (elements.accuracy) elements.accuracy.textContent = `${score}%`;
    if (elements.resultStreak) elements.resultStreak.textContent = String(streak.count);
    renderHome();
    setScreen("results");
  }

  elements.answers.forEach((button, index) => {
    button.addEventListener("click", () => selectAnswer(index));
  });
  elements.start.addEventListener("click", () => {
    if (state.completed) {
      renderResults();
    } else {
      setScreen("quiz");
      renderQuestion();
    }
  });
  elements.returnHome.addEventListener("click", () => {
    if (state.completed) renderHome();
    setScreen("home");
  });

  loadSavedState();
  renderHome();
  if (state.completed) {
    renderResults();
  } else {
    setScreen("home");
  }
})();
