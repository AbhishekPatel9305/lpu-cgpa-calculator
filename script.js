document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "lpu-cgpa-calculator-v3";
  let semesters = [];

  const semestersContainer = document.getElementById("semesters-container");
  const addSemesterBtn = document.getElementById("add-semester-btn");
  const resetBtn = document.getElementById("reset-btn");
  const finalCgpaEl = document.getElementById("final-cgpa");
  const finalCreditsEl = document.getElementById("final-credits");
  const liveTgpaEl = document.getElementById("live-tgpa");
  const liveCgpaEl = document.getElementById("live-cgpa");
  const semesterTemplate = document.getElementById("semester-template");
  const subjectRowTemplate = document.getElementById("subject-row-template");

  function getPointsFromMarks(marks) {
    if (marks >= 90) return 10;
    if (marks >= 80) return 9;
    if (marks >= 70) return 8;
    if (marks >= 60) return 7;
    if (marks >= 50) return 6;
    if (marks >= 45) return 5;
    if (marks >= 40) return 4;
    return 0;
  }

  function validNumber(input, min, max, label) {
    if (input.value.trim() === "") {
      input.setCustomValidity("");
      input.removeAttribute("aria-invalid");
      return null;
    }
    const value = Number(input.value);
    if (!Number.isFinite(value) || value < min || value > max) {
      input.setCustomValidity(label + " must be between " + min + " and " + max + ".");
      input.setAttribute("aria-invalid", "true");
      return null;
    }
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    return value;
  }

  function saveData() {
    const data = [...semestersContainer.querySelectorAll(".semester-card")].map(card => ({
      subjects: [...card.querySelectorAll(".subject-row")].map(row => ({
        name: row.querySelector(".subject-name").value,
        credits: row.querySelector(".credit-input").value,
        type: row.querySelector(".input-type-selector").value,
        marks: row.querySelector(".marks-input").value,
        grade: row.querySelector(".grade-select").value
      }))
    }));
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (error) {
      console.warn("Unable to save calculator data.", error);
    }
  }

  function addSemester(subjects = null) {
    const clone = semesterTemplate.content.cloneNode(true);
    const semesterEl = clone.querySelector(".semester-card");
    const semesterId = Date.now() + Math.random();
    semesterEl.dataset.id = semesterId;
    semesterEl.querySelector(".semester-number").textContent =
      semestersContainer.querySelectorAll(".semester-card").length + 1;

    const subjectsList = semesterEl.querySelector(".subjects-list");
    semesterEl.querySelector(".add-subject-btn").addEventListener("click", () => addSubject(subjectsList, semesterEl));

    const quickAddInput = semesterEl.querySelector(".quick-add-count");
    semesterEl.querySelector(".quick-add-btn").addEventListener("click", () => {
      const count = validNumber(quickAddInput, 1, 10, "Number of subjects");
      if (count === null) { quickAddInput.reportValidity(); return; }
      for (let i = 0; i < Math.floor(count); i++) addSubject(subjectsList, semesterEl);
      saveData();
    });

    semesterEl.querySelector(".delete-semester").addEventListener("click", () => {
      semesterEl.remove();
      renumberSemesters();
      updateOverallResults();
      saveData();
    });

    semestersContainer.appendChild(semesterEl);
    if (subjects && subjects.length) {
      subjects.forEach(subject => addSubject(subjectsList, semesterEl, subject));
    } else if (!subjects) {
      addSubject(subjectsList, semesterEl);
    }
    calculateSemester(semesterEl, false);
    return semesterEl;
  }

  function addSubject(listEl, semesterEl, saved = null) {
    const clone = subjectRowTemplate.content.cloneNode(true);
    const row = clone.querySelector(".subject-row");
    const currentCount = listEl.querySelectorAll(".subject-row").length + 1;
    const nameInput = row.querySelector(".subject-name");
    const creditInput = row.querySelector(".credit-input");
    const marksInput = row.querySelector(".marks-input");
    const gradeSelect = row.querySelector(".grade-select");
    const typeSelector = row.querySelector(".input-type-selector");

    nameInput.value = saved?.name || "Subject " + currentCount;
    if (saved) {
      creditInput.value = saved.credits ?? "";
      typeSelector.value = saved.type || "marks";
      marksInput.value = saved.marks ?? "";
      gradeSelect.value = saved.grade ?? "10";
    }

    function syncInputMode() {
      const isGrade = typeSelector.value === "grade";
      marksInput.classList.toggle("hidden", isGrade);
      gradeSelect.classList.toggle("hidden", !isGrade);
    }
    syncInputMode();

    typeSelector.addEventListener("change", () => {
      syncInputMode();
      calculateSemester(semesterEl);
      saveData();
    });

    [creditInput, marksInput, gradeSelect, nameInput].forEach(input => {
      input.addEventListener("input", () => {
        if (input === creditInput) validNumber(input, 1, 10, "Credits");
        if (input === marksInput) validNumber(input, 0, 100, "Marks");
        calculateSemester(semesterEl);
        saveData();
      });
      input.addEventListener("change", () => {
        if (input === creditInput) validNumber(input, 1, 10, "Credits");
        if (input === marksInput) validNumber(input, 0, 100, "Marks");
        calculateSemester(semesterEl);
        saveData();
      });
    });

    row.querySelector(".delete-subject").addEventListener("click", () => {
      row.remove();
      calculateSemester(semesterEl);
      saveData();
    });

    listEl.appendChild(row);
  }

  function renumberSemesters() {
    semestersContainer.querySelectorAll(".semester-card").forEach((card, index) => {
      card.querySelector(".semester-number").textContent = index + 1;
    });
  }

  function calculateSemester(semesterEl, shouldSave = true) {
    let totalCredits = 0;
    let totalPoints = 0;
    let projectedTotalPoints = 0;
    let hasInvalid = false;

    semesterEl.querySelectorAll(".subject-row").forEach(row => {
      const creditInput = row.querySelector(".credit-input");
      const marksInput = row.querySelector(".marks-input");
      const credits = validNumber(creditInput, 1, 10, "Credits");
      const type = row.querySelector(".input-type-selector").value;
      let points = 0;
      let projectedPoints = 0;
      let isFail = false;
      let hasValue = false;

      if (type === "marks") {
        const marks = validNumber(marksInput, 0, 100, "Marks");
        hasValue = marks !== null;
        if (marksInput.value.trim() !== "" && marks === null) hasInvalid = true;
        if (hasValue) {
          points = getPointsFromMarks(marks);
          isFail = marks < 40;
          if (credits === 4) {
            if (marks < 40) projectedPoints = 0;
            else if (marks >= 87) projectedPoints = 10;
            else if (marks >= 77) projectedPoints = 9;
            else if (marks >= 67) projectedPoints = 8;
            else if (marks >= 57) projectedPoints = 7;
            else if (marks >= 47) projectedPoints = 6;
            else projectedPoints = 5;
          } else projectedPoints = points;
        }
      } else {
        points = Number(row.querySelector(".grade-select").value);
        projectedPoints = points;
        hasValue = true;
        isFail = points === 0;
      }

      if (creditInput.value.trim() !== "" && credits === null) hasInvalid = true;
      const failIndicator = row.querySelector(".fail-indicator");
      row.classList.toggle("is-fail", isFail && hasValue);
      if (failIndicator) failIndicator.textContent = isFail && hasValue ? "FAIL (F)" : "";

      if (credits !== null && hasValue) {
        totalCredits += credits;
        totalPoints += points * credits;
        projectedTotalPoints += projectedPoints * credits;
      }
    });

    const tgpa = totalCredits > 0 && !hasInvalid ? (totalPoints / totalCredits).toFixed(2) : "--";
    semesterEl.querySelector(".sgpa-value").textContent = tgpa;
    semesterEl.dataset.credits = totalCredits;
    semesterEl.dataset.points = totalPoints;
    semesterEl.dataset.projectedPoints = projectedTotalPoints;
    semesterEl.dataset.invalid = hasInvalid ? "true" : "false";
    updateOverallResults();
    if (shouldSave) saveData();
  }

  function updateOverallResults() {
    let totalCredits = 0, totalPoints = 0, projectedPoints = 0;
    let currentTermCredits = 0, currentTermPoints = 0;
    const cards = [...semestersContainer.querySelectorAll(".semester-card")];

    cards.forEach(card => {
      const credits = Number(card.dataset.credits || 0);
      const points = Number(card.dataset.points || 0);
      if (card.dataset.invalid === "true") return;
      totalCredits += credits;
      totalPoints += points;
      projectedPoints += Number(card.dataset.projectedPoints || 0);
    });

    const current = cards[cards.length - 1];
    if (current && current.dataset.invalid !== "true") {
      currentTermCredits = Number(current.dataset.credits || 0);
      currentTermPoints = Number(current.dataset.points || 0);
    }
    const cgpa = totalCredits ? (totalPoints / totalCredits).toFixed(2) : "--";
    const tgpa = currentTermCredits ? (currentTermPoints / currentTermCredits).toFixed(2) : "--";

    finalCgpaEl.textContent = cgpa;
    finalCreditsEl.textContent = totalCredits || "--";
    if (liveCgpaEl) liveCgpaEl.textContent = cgpa;
    if (liveTgpaEl) liveTgpaEl.textContent = tgpa;

    const projectedEl = document.getElementById("projected-cgpa-row");
    const projectedValueEl = document.getElementById("projected-cgpa");
    if (totalCredits && cgpa !== "--" && Math.abs(Number(cgpa) - projectedPoints / totalCredits) > 0.009) {
      projectedEl.classList.remove("hidden");
      projectedValueEl.textContent = (projectedPoints / totalCredits).toFixed(2);
    } else projectedEl.classList.add("hidden");
  }

  function loadData() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch (_) { saved = null; }
    if (!Array.isArray(saved) || !saved.length) {
      addSemester();
      return;
    }
    saved.forEach(term => addSemester(Array.isArray(term.subjects) ? term.subjects : []));
    renumberSemesters();
    updateOverallResults();
  }

  addSemesterBtn.addEventListener("click", () => {
    addSemester();
    saveData();
  });

  resetBtn.addEventListener("click", () => {
    if (!window.confirm("Reset all terms and subjects? This cannot be undone.")) return;
    semestersContainer.innerHTML = "";
    semesters = [];
    addSemester();
    updateOverallResults();
    saveData();
  });

  loadData();
});