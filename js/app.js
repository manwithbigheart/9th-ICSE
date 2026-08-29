// Class IX Exam Preparation & Study Tracker Dashboard Logic

// State management
let appState = {
  studentName: "",
  dailyStudyTargetHours: 3,
  preferredStartTime: "16:00",
  streak: {
    current: 0,
    best: 0,
    lastStudyDate: null
  },
  questionsSolved: 0,
  completedMissions: 0,
  syllabus: {},
  mistakes: [],
  completedTests: [],
  revisionLoops: {}, // chapterId -> [true, false, false, false, false] (First, Rev1, Rev2, Rev3, Final)
  pomoSessionsToday: 0,
  soundEffectsEnabled: true,
  remindersEnabled: true,
  browserNotifsEnabled: false,
  theme: "light",
  examReviews: {}, // subjectName -> reviewObject
  dailyChecklist: []
};

// Exam Timetable Definitions
const EXAMS = [
  { subject: "Mathematics", dateStr: "2026-09-14T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "English II", dateStr: "2026-09-15T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "Biology", dateStr: "2026-09-16T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "Physics", dateStr: "2026-09-17T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "Geography", dateStr: "2026-09-18T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "Hindi/Bengali", dateStr: "2026-09-21T08:30:00", timeStr: "1st Shift: 8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "Moral", dateStr: "2026-09-21T10:45:00", timeStr: "2nd Shift: 10:45 AM – 12:45 PM", endHour: 12, endMin: 45 },
  { subject: "English I", dateStr: "2026-09-22T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "Chemistry", dateStr: "2026-09-23T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "Economics/Computer", dateStr: "2026-09-24T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 },
  { subject: "History/Civics", dateStr: "2026-09-25T08:30:00", timeStr: "8:30 AM – 10:30 AM", endHour: 10, endMin: 30 }
];

// Active Test State
let activeTestState = {
  testId: null,
  subject: "",
  name: "",
  questions: [],
  currentQuestionIndex: 0,
  answers: {}, // questionId -> selectedIndex
  markedForReview: {}, // questionId -> boolean
  timeLeft: 0,
  timerInterval: null,
  totalTime: 0
};

// Pomodoro Timer State
let pomoTimerState = {
  timeLeft: 1500, // 25 min default
  totalDuration: 1500,
  isRunning: false,
  interval: null,
  type: "work" // work or break
};

// DOM Elements & Initialization
document.addEventListener("DOMContentLoaded", () => {
  initApp();
  setupEventListeners();
  startTimers();
});

// Init App State
function initApp() {
  const localData = localStorage.getItem("class9_tracker_state");
  if (localData) {
    try {
      appState = JSON.parse(localData);
      
      // Ensure key properties exist (for backward compatibility / safety updates)
      if (!appState.syllabus || Object.keys(appState.syllabus).length === 0) {
        appState.syllabus = JSON.parse(JSON.stringify(DEFAULT_SYLLABUS));
      }
      if (!appState.revisionLoops) appState.revisionLoops = {};
      if (!appState.dailyChecklist || appState.dailyChecklist.length === 0) {
        generateDailyChecklist();
      }
    } catch (e) {
      console.error("Error parsing local state, resetting data:", e);
      resetStateData(false);
    }
  } else {
    resetStateData(false);
  }

  // Set Theme
  document.documentElement.setAttribute("data-theme", appState.theme);
  updateThemeIcon();

  // Check Onboarding
  if (!appState.studentName) {
    const onboardModal = new bootstrap.Modal(document.getElementById('onboardingModal'));
    onboardModal.show();
  }

  // Populate filter selectors
  populateFilters();
  
  // Render Dashboard
  renderAllViews();
}

function saveState() {
  localStorage.setItem("class9_tracker_state", JSON.stringify(appState));
}

function resetStateData(reload = true) {
  appState = {
    studentName: "",
    dailyStudyTargetHours: 3,
    preferredStartTime: "16:00",
    streak: {
      current: 0,
      best: 0,
      lastStudyDate: null
    },
    questionsSolved: 0,
    completedMissions: 0,
    syllabus: JSON.parse(JSON.stringify(DEFAULT_SYLLABUS)),
    mistakes: [],
    completedTests: [],
    revisionLoops: {},
    pomoSessionsToday: 0,
    soundEffectsEnabled: true,
    remindersEnabled: true,
    browserNotifsEnabled: false,
    theme: "light",
    examReviews: {},
    dailyChecklist: []
  };
  
  // Generate initial revision loop arrays
  Object.keys(appState.syllabus).forEach(subj => {
    appState.syllabus[subj].forEach(chapter => {
      appState.revisionLoops[chapter.id] = [false, false, false, false, false];
    });
  });

  generateDailyChecklist();
  saveState();
  if (reload) window.location.reload();
}

function generateDailyChecklist() {
  appState.dailyChecklist = [
    { id: "task-1", text: "Morning revision (30-45 min active recall)", done: false },
    { id: "task-2", text: "Complete today's designated syllabus chapter", done: false },
    { id: "task-3", text: "Practice 20 subject numericals / questions", done: false },
    { id: "task-4", text: "Revise yesterday's flagged weak concept", done: false },
    { id: "task-5", text: "Take one subject mini-mock test", done: false },
    { id: "task-6", text: "Review logged errors in Mistake Notebook", done: false },
    { id: "task-7", text: "Set tomorrow's targets in study plan", done: false },
    { id: "task-8", text: "Sleep on time (7.5 - 9 hours target)", done: false }
  ];
}

// Check if it's a new day to reset daily items
function checkNewDayReset() {
  const todayStr = new Date().toDateString();
  const lastStudy = appState.streak.lastStudyDate;
  if (lastStudy && lastStudy !== todayStr) {
    // It's a new day!
    // Check if the streak is broken (more than 1 day missed)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();
    
    if (lastStudy !== yesterdayStr) {
      // Streak broken
      appState.streak.current = 0;
    }
    
    // Reset daily activities
    generateDailyChecklist();
    appState.pomoSessionsToday = 0;
    saveState();
    renderAllViews();
  }
}

// Setup Event Listeners
function setupEventListeners() {
  // Menu Off-Canvas Toggle
  const menuToggle = document.getElementById("menuToggle");
  const sidebar = document.getElementById("appSidebar");
  const backdrop = document.getElementById("sidebarBackdrop");

  const toggleSidebar = () => {
    sidebar.classList.toggle("show");
    backdrop.classList.toggle("show");
  };

  menuToggle.addEventListener("click", toggleSidebar);
  backdrop.addEventListener("click", toggleSidebar);

  // Tab Link Clicks
  document.querySelectorAll(".nav-item-link").forEach(link => {
    link.addEventListener("click", (e) => {
      const targetTab = link.getAttribute("data-tab");
      switchTab(targetTab);
      
      // Close sidebar on mobile
      if (window.innerWidth < 992) {
        sidebar.classList.remove("show");
        backdrop.classList.remove("remove");
        backdrop.classList.remove("show");
      }
    });
  });

  // Onboarding controls
  document.getElementById("onboardNextBtn1").addEventListener("click", () => {
    const name = document.getElementById("onboardStudentName").value.trim();
    if (name) {
      appState.studentName = name;
      document.getElementById("onboardStep1").classList.remove("active");
      document.getElementById("onboardStep2").classList.add("active");
    } else {
      showToast("Please enter your name.", "warning");
    }
  });

  document.getElementById("onboardBackBtn2").addEventListener("click", () => {
    document.getElementById("onboardStep2").classList.remove("active");
    document.getElementById("onboardStep1").classList.add("active");
  });

  document.querySelectorAll(".onboarding-target-opt").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".onboarding-target-opt").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  document.getElementById("onboardFinishBtn").addEventListener("click", () => {
    const activeOpt = document.querySelector(".onboarding-target-opt.active");
    let hours = 3;
    if (activeOpt) {
      hours = parseInt(activeOpt.getAttribute("data-hours"));
    }
    const customHours = parseInt(document.getElementById("onboardCustomHours").value);
    if (!isNaN(customHours) && customHours > 0) {
      hours = customHours;
    }

    appState.dailyStudyTargetHours = hours;
    saveState();
    
    const onboardModal = bootstrap.Modal.getInstance(document.getElementById('onboardingModal'));
    onboardModal.hide();
    
    // Update Greeting
    updateGreeting();
    renderAllViews();
    playSound("success");
    showToast(`Welcome ${appState.studentName}! Your study target is set to ${hours} hours daily.`, "success");
  });

  // Reset Checklist Button
  document.getElementById("resetDailyTasksBtn").addEventListener("click", () => {
    generateDailyChecklist();
    saveState();
    renderAllViews();
    showToast("Daily checklist reset.", "info");
  });

  // Settings: Save Profile
  document.getElementById("saveProfileSettingsBtn").addEventListener("click", () => {
    const name = document.getElementById("settingsStudentName").value.trim();
    const hours = parseInt(document.getElementById("settingsDailyHours").value);
    const start = document.getElementById("settingsStartTime").value;
    
    if (name && !isNaN(hours) && hours > 0) {
      appState.studentName = name;
      appState.dailyStudyTargetHours = hours;
      appState.preferredStartTime = start;
      saveState();
      updateGreeting();
      renderAllViews();
      playSound("success");
      showToast("Profile settings updated successfully.", "success");
    } else {
      showToast("Please enter valid name and study hours.", "warning");
    }
  });

  // Settings Toggles
  document.getElementById("settingsRemindersToggle").addEventListener("change", (e) => {
    appState.remindersEnabled = e.target.checked;
    saveState();
  });
  document.getElementById("settingsBrowserNotifs").addEventListener("change", (e) => {
    appState.browserNotifsEnabled = e.target.checked;
    if (e.target.checked && Notification.permission !== "granted") {
      Notification.requestPermission().then(permission => {
        if (permission !== "granted") {
          appState.browserNotifsEnabled = false;
          e.target.checked = false;
          saveState();
        }
      });
    }
    saveState();
  });
  document.getElementById("settingsSoundsToggle").addEventListener("change", (e) => {
    appState.soundEffectsEnabled = e.target.checked;
    saveState();
  });

  // Theme Switch
  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    appState.theme = appState.theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", appState.theme);
    updateThemeIcon();
    saveState();
  });

  // Data Actions: Reset & Export
  document.getElementById("resetProgressBtn").addEventListener("click", () => {
    if (confirm("Are you sure you want to delete all study statistics, mistakes, and checklist progress? This action is irreversible.")) {
      resetStateData(true);
    }
  });

  document.getElementById("exportProgressBtn").addEventListener("click", () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appState, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `Class9_ExamTracker_${appState.studentName || 'Backup'}.json`);
    dlAnchorElem.click();
  });

  // Syllabus filters / chapter add
  document.getElementById("addNewChapterBtn").addEventListener("click", () => {
    openChapterModal("add");
  });

  document.getElementById("chapterModalSaveBtn").addEventListener("click", saveChapterModal);

  // Mistake Notebook controls
  document.getElementById("addNewMistakeBtn").addEventListener("click", () => {
    openMistakeModal();
  });

  document.getElementById("mistakeModalSaveBtn").addEventListener("click", saveMistakeModal);

  document.getElementById("mistakeSubjectFilter").addEventListener("change", renderMistakesList);
  document.getElementById("mistakeStatusFilter").addEventListener("change", renderMistakesList);

  // Revision Filters
  document.getElementById("revisionSubjectFilter").addEventListener("change", renderRevisionMatrix);

  // Test Filters
  document.getElementById("testSubjectFilter").addEventListener("change", renderTestSeriesList);

  // Mock Exam active operations
  document.getElementById("prevQuestionBtn").addEventListener("click", () => navigateQuestion(-1));
  document.getElementById("nextQuestionBtn").addEventListener("click", () => navigateQuestion(1));
  document.getElementById("markForReviewBtn").addEventListener("click", markQuestionForReview);
  document.getElementById("submitExamBtn").addEventListener("click", () => submitActiveTest(false));
  document.getElementById("closeResultBtn").addEventListener("click", closeActiveTestResult);

  // Pomodoro timer buttons
  document.getElementById("pomoStartBtn").addEventListener("click", togglePomoTimer);
  document.getElementById("pomoResetBtn").addEventListener("click", resetPomoTimer);
  document.getElementById("pomoStartBtn2").addEventListener("click", togglePomoTimer);
  document.getElementById("pomoResetBtn2").addEventListener("click", resetPomoTimer);

  // Post Exam Review Save
  document.getElementById("saveExamReviewBtn").addEventListener("click", saveExamReview);

  // Next Best Action navigation trigger
  document.getElementById("bestActionGoBtn").addEventListener("click", executeNextBestAction);
}

// Switch Tabs
function switchTab(tabId) {
  document.querySelectorAll(".nav-item-link").forEach(link => {
    if (link.getAttribute("data-tab") === tabId) {
      link.classList.add("active");
    } else {
      link.classList.remove("active");
    }
  });

  document.querySelectorAll(".tab-content-view").forEach(view => {
    if (view.id === `${tabId}-tab`) {
      view.classList.add("active");
    } else {
      view.classList.remove("active");
    }
  });

  // Custom renders when opening tabs
  if (tabId === "analytics") {
    renderAnalyticsCharts();
  } else if (tabId === "syllabus") {
    renderSyllabusTracker();
  } else if (tabId === "revision") {
    renderRevisionMatrix();
  } else if (tabId === "tests") {
    // If a test is currently running, don't clear it. Just ensure layout matches.
    if (!activeTestState.testId) {
      renderTestSeriesList();
    }
  } else if (tabId === "mistakes") {
    renderMistakesList();
  } else if (tabId === "timetable") {
    renderTimetablePage();
  } else if (tabId === "today-plan") {
    renderTodayPlanView();
  }
}

// Update Theme Icon
function updateThemeIcon() {
  const icon = document.getElementById("themeToggleIcon");
  if (appState.theme === "dark") {
    icon.className = "bi bi-sun-fill text-warning";
  } else {
    icon.className = "bi bi-moon-fill text-dark";
  }
}

// Greeting calculation
function updateGreeting() {
  const hour = new Date().getHours();
  let greet = "Good Day";
  if (hour < 12) greet = "Good Morning";
  else if (hour < 17) greet = "Good Afternoon";
  else greet = "Good Evening";

  const studentName = appState.studentName || "Student";
  document.getElementById("userGreeting").textContent = `${greet}, ${studentName}! 👋`;
  
  // Format topbar date
  const now = new Date();
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  document.getElementById("currentDateStr").textContent = now.toLocaleDateString('en-US', options);
}

// Render All Views
function renderAllViews() {
  updateGreeting();
  updateStreak();
  updateReadinessScore();
  renderDailyMissions();
  renderNextBestAction();
  
  // Sync form inputs in settings
  document.getElementById("settingsStudentName").value = appState.studentName || "";
  document.getElementById("settingsDailyHours").value = appState.dailyStudyTargetHours;
  document.getElementById("settingsStartTime").value = appState.preferredStartTime;
  document.getElementById("settingsRemindersToggle").checked = appState.remindersEnabled;
  document.getElementById("settingsBrowserNotifs").checked = appState.browserNotifsEnabled;
  document.getElementById("settingsSoundsToggle").checked = appState.soundEffectsEnabled;
}

// Update Streak Elements
function updateStreak() {
  document.getElementById("streakLabel").textContent = `${appState.streak.current} Days`;
}

// Increment Study Streak
function incrementStreak() {
  const todayStr = new Date().toDateString();
  if (appState.streak.lastStudyDate !== todayStr) {
    appState.streak.current++;
    if (appState.streak.current > appState.streak.best) {
      appState.streak.best = appState.streak.current;
    }
    appState.streak.lastStudyDate = todayStr;
    saveState();
    updateStreak();
    playSound("success");
    showToast(`🔥 Daily Study Streak Active: ${appState.streak.current} Days!`, "success");
  }
}

// Readiness & Productivity Score calculations
function updateReadinessScore() {
  // Formula weights:
  // - Syllabus completion (40%)
  // - Revision loops completion (25%)
  // - Average Test Score (25%)
  // - Question practice target rate (10%)
  
  // 1. Syllabus Progress
  let totalWeightedChapters = 0;
  let completedWeightedChapters = 0;
  
  Object.keys(appState.syllabus).forEach(subj => {
    appState.syllabus[subj].forEach(ch => {
      const weight = ch.weight || 1.0;
      totalWeightedChapters += weight;
      
      let rate = 0;
      if (ch.status === "completed" || ch.confidence === "mastered") rate = 1.0;
      else if (ch.confidence === "strong") rate = 0.8;
      else if (ch.status === "in-progress" || ch.confidence === "needs-revision") rate = 0.55;
      else if (ch.confidence === "in-progress") rate = 0.4;
      
      completedWeightedChapters += (rate * weight);
    });
  });

  const syllabusProgress = totalWeightedChapters > 0 ? (completedWeightedChapters / totalWeightedChapters) : 0;
  const syllabusPercent = Math.round(syllabusProgress * 100);

  // 2. Revision loops progress
  let totalLoops = 0;
  let completedLoops = 0;
  
  Object.keys(appState.revisionLoops).forEach(chId => {
    const loops = appState.revisionLoops[chId] || [false, false, false, false, false];
    totalLoops += 5;
    completedLoops += loops.filter(Boolean).length;
  });
  
  const revisionProgress = totalLoops > 0 ? (completedLoops / totalLoops) : 0;

  // 3. Test Averages
  let testCount = appState.completedTests.length;
  let totalScoreSum = 0;
  appState.completedTests.forEach(t => {
    totalScoreSum += t.score;
  });
  const avgTestScore = testCount > 0 ? (totalScoreSum / testCount) : 0; // 0 to 100

  // 4. Questions Solved Target (Advising 200 questions solved for IX Half-Yearly)
  const qSolvedFactor = Math.min(appState.questionsSolved / 200, 1.0);

  // Calculate composite readiness score
  const score = Math.round(
    (syllabusProgress * 40) + 
    (revisionProgress * 25) + 
    ((avgTestScore / 100) * 25) + 
    (qSolvedFactor * 10)
  );

  // Render on Dashboard
  document.getElementById("readinessScoreVal").textContent = `${score}%`;
  document.getElementById("overallSyllabusProgressLabel").textContent = `${syllabusPercent}%`;
  document.getElementById("overallSyllabusProgressBar").style.width = `${syllabusPercent}%`;

  let readinessLevel = "Needs Immediate Attention";
  let colorClass = "text-danger";
  let description = "Begin tracking and revising basic chapters to raise scores.";

  if (score >= 80) {
    readinessLevel = "Well Prepared 🟢";
    colorClass = "text-success";
    description = "Excellent consistency! Focus on final mock exams and mistake logs.";
  } else if (score >= 60) {
    readinessLevel = "Needs More Revision 🟡";
    colorClass = "text-warning";
    description = "Syllabus is stable, but revision loops and test scores require practice.";
  }

  const levelEl = document.getElementById("readinessLevelText");
  levelEl.textContent = readinessLevel;
  levelEl.className = `fw-bold mb-1 ${colorClass}`;
  
  // Custom suggestion note
  let suggestion = description;
  if (testCount > 0 && avgTestScore < 60) {
    suggestion += " Your test scores are low. Study formulas before retrying tests.";
  }
  document.getElementById("readinessDescriptionText").textContent = suggestion;
}

// Render Today's Missions Checklist
function renderDailyMissions() {
  const container = document.getElementById("dailyMissionContainer");
  container.innerHTML = "";

  let doneCount = 0;
  
  appState.dailyChecklist.forEach((task, idx) => {
    if (task.done) doneCount++;

    const item = document.createElement("div");
    item.className = `checklist-item ${task.done ? 'completed' : ''}`;
    item.innerHTML = `
      <input type="checkbox" id="${task.id}" ${task.done ? 'checked' : ''}>
      <label class="form-check-label flex-grow-1" for="${task.id}">
        <span>${task.text}</span>
      </label>
    `;
    
    // Bind toggle event
    item.querySelector("input").addEventListener("change", (e) => {
      task.done = e.target.checked;
      
      // Synthesis click tone
      playSound("click");
      
      if (task.done) {
        incrementStreak();
        appState.completedMissions++;
      }
      
      saveState();
      renderDailyMissions();
      updateReadinessScore();
      
      // Update Today Plan view if active
      if (document.getElementById("today-plan-tab").classList.contains("active")) {
        renderTodayPlanView();
      }
    });

    container.appendChild(item);
  });

  const pct = Math.round((doneCount / appState.dailyChecklist.length) * 100);
  document.getElementById("todayTaskProgressLabel").textContent = `${pct}%`;
  document.getElementById("todayTaskProgressBar").style.width = `${pct}%`;
}

// Smart Recommendation Engine: YOUR NEXT BEST ACTION
function renderNextBestAction() {
  let actionText = "Start by reading your first Mathematics chapter!";
  let actionSubject = "Mathematics";
  let actionChapterId = null;

  // Let's identify the nearest exam
  const now = new Date();
  const upcomingExams = EXAMS.filter(e => new Date(e.dateStr) > now);
  const nextExam = upcomingExams.length > 0 ? upcomingExams[0] : null;

  if (nextExam) {
    const daysToExam = Math.ceil((new Date(nextExam.dateStr) - now) / (1000 * 60 * 60 * 24));
    
    // Find weak chapters in that next exam subject
    const subjectChapters = appState.syllabus[nextExam.subject] || [];
    const weakChapter = subjectChapters.find(ch => 
      ch.confidence === "none" || ch.confidence === "in-progress" || ch.confidence === "needs-revision"
    );

    if (weakChapter) {
      actionText = `Revise ${nextExam.subject} — ${weakChapter.chapter}. Reason: Your confidence in this is low, and the exam is in ${daysToExam} days.`;
      actionSubject = nextExam.subject;
      actionChapterId = weakChapter.id;
    } else {
      // Look for a test with low score in this subject
      const testResults = appState.completedTests.filter(t => t.subject === nextExam.subject);
      const lowTest = testResults.find(t => t.percentage < 65);
      
      if (lowTest) {
        actionText = `Practice a Mock Test for ${nextExam.subject}. Reason: Your previous test score average is below 65%.`;
        actionSubject = nextExam.subject;
      } else {
        // Broad default
        actionText = `Take a quick Practice Test in ${nextExam.subject} to verify exam readiness.`;
        actionSubject = nextExam.subject;
      }
    }
  } else {
    // All exams completed, recommend reviewing mistakes
    if (appState.mistakes.filter(m => !m.resolved).length > 0) {
      actionText = "Review and clear unresolved issues in your Mistake Notebook.";
      actionSubject = "mistakes";
    } else {
      actionText = "All exams completed! Excellent job completing your study tracker. 🚀";
      actionSubject = "dashboard";
    }
  }

  document.getElementById("bestActionRecommend").textContent = actionText;
  
  // Store subject context on button dataset
  document.getElementById("bestActionGoBtn").setAttribute("data-target-subject", actionSubject);
  if (actionChapterId) {
    document.getElementById("bestActionGoBtn").setAttribute("data-target-chapter", actionChapterId);
  } else {
    document.getElementById("bestActionGoBtn").removeAttribute("data-target-chapter");
  }
}

// Execute Recommend Action
function executeNextBestAction() {
  const targetSubj = this.getAttribute("data-target-subject");
  const targetCh = this.getAttribute("data-target-chapter");

  if (targetSubj === "mistakes") {
    switchTab("mistakes");
  } else if (targetSubj === "dashboard") {
    switchTab("dashboard");
  } else {
    // Default open tests or syllabus
    if (targetCh) {
      switchTab("syllabus");
      // Highlight the Accordion or subject
      setTimeout(() => {
        const btn = document.querySelector(`[data-subject-trigger="${targetSubj}"]`);
        if (btn && btn.classList.contains("collapsed")) {
          btn.click();
        }
      }, 300);
    } else {
      switchTab("tests");
      // Select subject in dropdown filter
      const filter = document.getElementById("testSubjectFilter");
      if (filter) {
        filter.value = targetSubj;
        filter.dispatchEvent(new Event("change"));
      }
    }
  }
}

// Start Timer loops
function startTimers() {
  // countdown Update every second
  setInterval(updateExamCountdown, 1000);
  
  // Check daily reset target
  setInterval(checkNewDayReset, 60000);
  
  // Initial countdown call
  updateExamCountdown();
}

// Update Exam countdown Clock
function updateExamCountdown() {
  const now = new Date();
  
  // Filter for exams where the end time has not passed yet
  // An exam is considered active until its duration is complete.
  // Duration: 2 hours (8:30 AM to 10:30 AM). Shift 2 ends at 12:45 PM.
  const activeExams = EXAMS.filter(exam => {
    const examEnd = new Date(exam.dateStr);
    examEnd.setHours(exam.endHour, exam.endMin, 0);
    return examEnd > now;
  });

  document.getElementById("examsRemainingLabel").textContent = `${activeExams.length} Exams Remaining`;

  if (activeExams.length === 0) {
    // All exams completed
    document.getElementById("nextExamSubject").textContent = "Congratulations! 🎉";
    document.getElementById("nextExamDate").textContent = "Exams Completed";
    document.getElementById("nextExamTime").textContent = "";
    document.getElementById("cdDays").textContent = "00";
    document.getElementById("cdHours").textContent = "00";
    document.getElementById("cdMinutes").textContent = "00";
    document.getElementById("cdSeconds").textContent = "00";
    return;
  }

  const nextExam = activeExams[0];
  const examStart = new Date(nextExam.dateStr);
  const examEnd = new Date(nextExam.dateStr);
  examEnd.setHours(nextExam.endHour, nextExam.endMin, 0);

  // Check if we are currently IN the exam duration (Exam Day Mode)
  if (now >= examStart && now <= examEnd) {
    document.getElementById("nextExamSubject").innerHTML = `<span class="text-danger"><i class="bi bi-pencil-square animate-pulse"></i> TODAY IS YOUR ${nextExam.subject.toUpperCase()} EXAM!</span>`;
    document.getElementById("nextExamDate").textContent = "Exam in Progress";
    document.getElementById("nextExamTime").textContent = nextExam.timeStr;
    
    // Display remaining time in the exam
    const diff = examEnd - now;
    formatTimeBreakdown(diff);
    
    // Inject Pre-Exam guidelines priority checklist
    applyExamDayDashboardMode(nextExam.subject);
    return;
  }

  // Normal countdown to next exam
  document.getElementById("nextExamSubject").textContent = nextExam.subject;
  
  // Format start Date nicely
  const dOpt = { month: 'short', day: 'numeric', year: 'numeric' };
  document.getElementById("nextExamDate").textContent = examStart.toLocaleDateString('en-US', dOpt);
  document.getElementById("nextExamTime").textContent = nextExam.timeStr;

  const timeDiff = examStart - now;
  formatTimeBreakdown(timeDiff);
}

function formatTimeBreakdown(ms) {
  if (ms < 0) ms = 0;
  const sec = Math.floor(ms / 1000);
  const min = Math.floor(sec / 60);
  const hrs = Math.floor(min / 60);
  const days = Math.floor(hrs / 24);

  document.getElementById("cdDays").textContent = String(days).padStart(2, '0');
  document.getElementById("cdHours").textContent = String(hrs % 24).padStart(2, '0');
  document.getElementById("cdMinutes").textContent = String(min % 60).padStart(2, '0');
  document.getElementById("cdSeconds").textContent = String(sec % 60).padStart(2, '0');
}

// Special Exam Day Dashboard overrides
function applyExamDayDashboardMode(subject) {
  // If exam day matches today's date, inject pre-exam priority tips into today's mission
  const container = document.getElementById("dailyMissionContainer");
  
  // Let's modify the checklist display temporarily
  container.innerHTML = `
    <div class="alert alert-warning mb-0 p-3 rounded-3 border-warning">
      <h6 class="fw-bold"><i class="bi bi-shield-exclamation"></i> Exam-Day Critical Advice:</h6>
      <ul class="small mb-0 ps-3">
        <li>Do not start completely new chapters.</li>
        <li>Review formulas and mistake notebooks.</li>
        <li>Prepare stationeries, scale, and school ID.</li>
        <li>Stay hydrated and take deep breaths.</li>
      </ul>
      <div class="text-end mt-2">
        <button class="btn btn-success btn-sm rounded-pill" id="recordPostExamBtn" data-subject="${subject}">Record Exam Feedback</button>
      </div>
    </div>
  `;

  // Bind click for post-exam review modal
  document.getElementById("recordPostExamBtn").addEventListener("click", function() {
    const sub = this.getAttribute("data-subject");
    document.getElementById("examReviewSubjectName").textContent = `${sub} Exam Review`;
    document.getElementById("saveExamReviewBtn").setAttribute("data-review-subject", sub);
    
    // Reset ranges
    document.getElementById("examReviewScoreEst").value = 85;
    document.getElementById("examReviewScoreEstLabel").textContent = "85";
    document.getElementById("examReviewDiffTopics").value = "";
    document.getElementById("examReviewLesson").value = "";

    const reviewModal = new bootstrap.Modal(document.getElementById("examReviewModal"));
    reviewModal.show();
  });
}

// Save post-exam reviews
function saveExamReview() {
  const subj = this.getAttribute("data-review-subject");
  const confOpts = document.querySelectorAll(".review-conf-opt");
  let confidence = "Medium";
  confOpts.forEach(opt => {
    if (opt.classList.contains("active")) {
      confidence = opt.getAttribute("data-conf");
    }
  });

  const estScore = parseInt(document.getElementById("examReviewScoreEst").value);
  const diffTopics = document.getElementById("examReviewDiffTopics").value.trim();
  const lesson = document.getElementById("examReviewLesson").value.trim();

  appState.examReviews[subj] = {
    date: new Date().toISOString(),
    confidence,
    estimatedScore: estScore,
    difficultTopics: diffTopics,
    keyLessons: lesson
  };

  saveState();
  playSound("success");
  bootstrap.Modal.getInstance(document.getElementById("examReviewModal")).hide();
  showToast(`Exam review logged for ${subj}. Great job completing this!`, "success");
  
  // Re-render
  renderAllViews();
}

// Register review button events in modal
document.querySelectorAll(".review-conf-opt").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".review-conf-opt").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
  });
});

// Update slider labels
document.getElementById("examReviewScoreEst").addEventListener("input", (e) => {
  document.getElementById("examReviewScoreEstLabel").textContent = e.target.value;
});

// Render Exam Timetable view
function renderTimetablePage() {
  const container = document.getElementById("timetableListContainer");
  container.innerHTML = "";
  
  const now = new Date();

  EXAMS.forEach((exam) => {
    const examStart = new Date(exam.dateStr);
    const examEnd = new Date(exam.dateStr);
    examEnd.setHours(exam.endHour, exam.endMin, 0);

    let statusClass = "timeline-card";
    let statusText = "Upcoming";
    let iconClass = "bi-calendar-event text-primary";

    if (now > examEnd) {
      statusClass = "timeline-card passed bg-light";
      statusText = "Completed";
      iconClass = "bi-check-circle-fill text-success";
    } else if (now >= examStart && now <= examEnd) {
      statusClass = "timeline-card next-exam";
      statusText = "IN PROGRESS";
      iconClass = "bi-pencil-square text-danger animate-pulse";
    }

    // Calculate subject-specific readiness rating
    let subjectProgressPct = 0;
    const chapters = appState.syllabus[exam.subject] || [];
    if (chapters.length > 0) {
      const completed = chapters.filter(c => c.status === "completed" || c.confidence === "mastered").length;
      subjectProgressPct = Math.round((completed / chapters.length) * 100);
    }

    const card = document.createElement("div");
    card.className = `custom-card ${statusClass} py-3`;
    card.innerHTML = `
      <div class="row align-items-center g-3">
        <div class="col-md-2 text-center text-md-start">
          <h5 class="fw-bold mb-0 text-uppercase text-secondary" style="font-size: 0.85rem;">
            ${examStart.toLocaleDateString('en-US', { weekday: 'short' })}
          </h5>
          <h2 class="fw-extrabold mb-0" style="font-family: var(--font-heading);">${examStart.getDate()}</h2>
          <small class="text-muted text-uppercase fw-bold" style="font-size: 10px;">
            ${examStart.toLocaleDateString('en-US', { month: 'short' })} 2026
          </small>
        </div>
        <div class="col-md-5">
          <div class="d-flex align-items-center gap-2 mb-1">
            <i class="${iconClass}"></i>
            <span class="badge bg-secondary bg-opacity-10 text-secondary rounded-pill small">${statusText}</span>
          </div>
          <h4 class="fw-bold mb-1">${exam.subject}</h4>
          <span class="text-muted small"><i class="bi bi-clock me-1"></i> ${exam.timeStr}</span>
        </div>
        <div class="col-md-3">
          <div class="d-flex justify-content-between mb-1 small">
            <span class="text-muted">Subject Prep meter</span>
            <span class="fw-bold">${subjectProgressPct}%</span>
          </div>
          <div class="progress-container">
            <div class="progress-bar-fill bg-success" style="width: ${subjectProgressPct}%;"></div>
          </div>
        </div>
        <div class="col-md-2 text-end">
          ${now > examEnd && appState.examReviews[exam.subject] ? 
            `<span class="badge bg-success-glow text-success border border-success p-2 rounded"><i class="bi bi-check2"></i> Reviewed</span>` : 
            now > examEnd ?
            `<button class="btn btn-outline-success btn-sm rounded-pill record-exam-btn" data-subject="${exam.subject}">Review</button>` :
            `<span class="text-muted small fw-bold">Next</span>`
          }
        </div>
      </div>
    `;

    // Bind late exam feedback buttons
    const btn = card.querySelector(".record-exam-btn");
    if (btn) {
      btn.addEventListener("click", () => {
        const sub = btn.getAttribute("data-subject");
        document.getElementById("examReviewSubjectName").textContent = `${sub} Exam Review`;
        document.getElementById("saveExamReviewBtn").setAttribute("data-review-subject", sub);
        
        // Reset ranges
        document.getElementById("examReviewScoreEst").value = 85;
        document.getElementById("examReviewScoreEstLabel").textContent = "85";
        document.getElementById("examReviewDiffTopics").value = "";
        document.getElementById("examReviewLesson").value = "";

        new bootstrap.Modal(document.getElementById("examReviewModal")).show();
      });
    }

    container.appendChild(card);
  });
}

// Today's Plan detailed view render
function renderTodayPlanView() {
  const container = document.getElementById("todayPlanChecklist");
  container.innerHTML = "";
  
  let doneCount = 0;
  
  appState.dailyChecklist.forEach((task) => {
    if (task.done) doneCount++;

    const item = document.createElement("div");
    item.className = `checklist-item ${task.done ? 'completed' : ''} p-2 hover-light rounded-3`;
    item.innerHTML = `
      <input type="checkbox" id="plan-${task.id}" ${task.done ? 'checked' : ''}>
      <label class="form-check-label flex-grow-1" for="plan-${task.id}">
        <span class="fw-semibold">${task.text}</span>
      </label>
    `;
    
    item.querySelector("input").addEventListener("change", (e) => {
      task.done = e.target.checked;
      playSound("click");
      if (task.done) {
        incrementStreak();
        appState.completedMissions++;
      }
      saveState();
      renderTodayPlanView();
      renderDailyMissions();
      updateReadinessScore();
    });

    container.appendChild(item);
  });

  const pct = Math.round((doneCount / appState.dailyChecklist.length) * 100);
  document.getElementById("todayPlanScore").textContent = `${doneCount * 12}/100`; // rough 12 points each
  document.getElementById("todayPlanProgressPercent").textContent = `${pct}% Done`;
  document.getElementById("todayPlanProgressBar").style.width = `${pct}%`;

  // Render Calendar dates
  renderCalendarGrid();
}

// Generate Calendar Days (September 2026)
function renderCalendarGrid() {
  const grid = document.getElementById("studyCalendarGrid");
  grid.innerHTML = "";

  // Day Headers
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  days.forEach(d => {
    const h = document.createElement("div");
    h.className = "calendar-day-header";
    h.textContent = d;
    grid.appendChild(h);
  });

  // September 2026 starts on a Tuesday (day 2)
  // Total 30 days
  const startDayOffset = 2; 
  const totalDays = 30;

  // Add dummy blank cells for offset
  for (let i = 0; i < startDayOffset; i++) {
    const blank = document.createElement("div");
    blank.className = "calendar-day other-month";
    grid.appendChild(blank);
  }

  // Generate calendar days
  for (let d = 1; d <= totalDays; d++) {
    const dayDate = new Date(`2026-09-${String(d).padStart(2, '0')}T00:00:00`);
    const dayStr = dayDate.toDateString();
    
    // Check if it's an exam day
    // Match date exactly
    const matchExam = EXAMS.find(exam => {
      const exDate = new Date(exam.dateStr);
      return exDate.getDate() === d && exDate.getMonth() === 8; // September
    });

    const isToday = new Date().getDate() === d && new Date().getMonth() === 8 && new Date().getFullYear() === 2026;

    const cell = document.createElement("div");
    cell.className = `calendar-day ${matchExam ? 'exam-day' : ''} ${isToday ? 'border-primary shadow-sm' : ''}`;
    
    cell.innerHTML = `
      <span class="fw-bold ${isToday ? 'text-primary' : ''}">${d}</span>
      <div class="calendar-day-dots">
        ${matchExam ? `<span class="calendar-dot bg-danger" title="Exam: ${matchExam.subject}"></span>` : ''}
      </div>
    `;

    // Click triggers simple alerts or studies
    cell.addEventListener("click", () => {
      if (matchExam) {
        showToast(`Exam Scheduled: ${matchExam.subject} on Sept ${d}, 2026`, "info");
      } else {
        showToast(`Sept ${d} Plan: Allocate focused revision modules.`, "info");
      }
    });

    grid.appendChild(cell);
  }
}

// Populate Category/Subject filters
function populateFilters() {
  const subjects = Object.keys(appState.syllabus);
  
  // Timetable page filters
  const revFilter = document.getElementById("revisionSubjectFilter");
  revFilter.innerHTML = `<option value="all">All Subjects</option>`;
  
  const testFilter = document.getElementById("testSubjectFilter");
  testFilter.innerHTML = "";
  
  const mistFilter = document.getElementById("mistakeSubjectFilter");
  mistFilter.innerHTML = `<option value="all">All Subjects</option>`;

  const mistModalSubj = document.getElementById("mistakeModalSubject");
  mistModalSubj.innerHTML = "";

  subjects.forEach(subj => {
    revFilter.innerHTML += `<option value="${subj}">${subj}</option>`;
    testFilter.innerHTML += `<option value="${subj}">${subj}</option>`;
    mistFilter.innerHTML += `<option value="${subj}">${subj}</option>`;
    mistModalSubj.innerHTML += `<option value="${subj}">${subj}</option>`;
  });
}

// Render Syllabus Tracker View
function renderSyllabusTracker() {
  const container = document.getElementById("syllabusSubjectsContainer");
  container.innerHTML = "";

  Object.keys(appState.syllabus).forEach((subject, sIdx) => {
    const chapters = appState.syllabus[subject];
    
    // Calculate progress
    let totalWeight = 0;
    let completedWeight = 0;
    
    chapters.forEach(ch => {
      const weight = ch.weight || 1.0;
      totalWeight += weight;
      
      let rate = 0;
      if (ch.status === "completed" || ch.confidence === "mastered") rate = 1.0;
      else if (ch.confidence === "strong") rate = 0.8;
      else if (ch.status === "in-progress" || ch.confidence === "needs-revision") rate = 0.5;
      
      const completedWeighted = (rate * weight);
      completedWeight += completedWeighted;
    });

    const progressPct = totalWeight > 0 ? Math.round((completedWeight / totalWeight) * 100) : 0;
    
    // Create Accordion Section for this subject
    const subjectCard = document.createElement("div");
    subjectCard.className = "col-12";
    subjectCard.innerHTML = `
      <div class="custom-card mb-3 p-0 overflow-hidden">
        <div class="d-flex align-items-center justify-content-between p-3 flex-wrap gap-2" style="background-color: var(--bg-tertiary);">
          <div class="d-flex align-items-center gap-3">
            <div class="card-icon-wrapper bg-glow-primary">
              <i class="bi bi-journals"></i>
            </div>
            <div>
              <h5 class="fw-bold mb-0">${subject}</h5>
              <small class="text-secondary">${chapters.length} Chapters</small>
            </div>
          </div>
          
          <div class="d-flex align-items-center gap-4 flex-wrap">
            <div style="width: 120px;">
              <div class="d-flex justify-content-between mb-1 small">
                <span class="text-muted">Progress</span>
                <span class="fw-bold">${progressPct}%</span>
              </div>
              <div class="progress-container">
                <div class="progress-bar-fill bg-success" style="width: ${progressPct}%;"></div>
              </div>
            </div>
            
            <button class="btn btn-sm btn-outline-secondary collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#collapseSubj-${sIdx}" data-subject-trigger="${subject}">
              <i class="bi bi-chevron-down"></i> Chapters
            </button>
          </div>
        </div>
        
        <div class="collapse" id="collapseSubj-${sIdx}">
          <div class="p-3">
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0">
                <thead class="table-light">
                  <tr>
                    <th>Chapter Name</th>
                    <th>Weight</th>
                    <th>Status</th>
                    <th>Confidence</th>
                    <th>Notes</th>
                    <th class="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody id="chapterRowsContainer-${sIdx}">
                  <!-- Chapters rows injected below -->
                </tbody>
              </table>
            </div>
            
            <div class="text-end p-2 mt-2">
              <button class="btn btn-sm btn-outline-primary rounded-pill inline-add-btn" data-subject="${subject}">
                <i class="bi bi-plus-circle me-1"></i> Add Chapter
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    container.appendChild(subjectCard);

    // Render chapter rows
    const rowsContainer = document.getElementById(`chapterRowsContainer-${sIdx}`);
    rowsContainer.innerHTML = "";

    if (chapters.length === 0) {
      rowsContainer.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-3">No chapters loaded. Add one below.</td></tr>`;
    }

    chapters.forEach((chapter, cIdx) => {
      let statusBadgeClass = "badge-not-started";
      let statusLabel = "🔴 Not Started";
      if (chapter.status === "completed") { statusBadgeClass = "badge-strong"; statusLabel = "🟢 Completed"; }
      else if (chapter.status === "in-progress") { statusBadgeClass = "badge-in-progress"; statusLabel = "🟠 Partially Completed"; }

      const row = document.createElement("tr");
      row.innerHTML = `
        <td class="fw-semibold">${chapter.chapter}</td>
        <td><span class="badge bg-secondary bg-opacity-10 text-secondary">${chapter.weight || 1.0}</span></td>
        <td>
          <select class="form-select form-select-sm ch-status-select" style="width: 140px;">
            <option value="not-started" ${chapter.status === 'not-started' ? 'selected' : ''}>🔴 Not Started</option>
            <option value="in-progress" ${chapter.status === 'in-progress' ? 'selected' : ''}>🟠 Partially Completed</option>
            <option value="completed" ${chapter.status === 'completed' ? 'selected' : ''}>🟢 Completed</option>
          </select>
        </td>
        <td>
          <select class="form-select form-select-sm ch-confidence-select" style="width: 150px;">
            <option value="none" ${chapter.confidence === 'none' ? 'selected' : ''}>🔴 Not Started</option>
            <option value="in-progress" ${chapter.confidence === 'in-progress' ? 'selected' : ''}>🟠 In Progress</option>
            <option value="needs-revision" ${chapter.confidence === 'needs-revision' ? 'selected' : ''}>🟡 Needs Revision</option>
            <option value="strong" ${chapter.confidence === 'strong' ? 'selected' : ''}>🟢 Strong</option>
            <option value="mastered" ${chapter.confidence === 'mastered' ? 'selected' : ''}>🔵 Mastered</option>
          </select>
        </td>
        <td>
          <span class="small text-muted text-truncate d-inline-block" style="max-width: 180px;" title="${chapter.notes || ''}">
            ${chapter.notes || '—'}
          </span>
        </td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-secondary p-1 border-0 edit-chapter-btn" title="Edit"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger p-1 border-0 delete-chapter-btn" title="Delete"><i class="bi bi-trash"></i></button>
        </td>
      `;

      // Status change handlers
      row.querySelector(".ch-status-select").addEventListener("change", (e) => {
        chapter.status = e.target.value;
        saveState();
        renderSyllabusTracker();
        updateReadinessScore();
      });

      row.querySelector(".ch-confidence-select").addEventListener("change", (e) => {
        chapter.confidence = e.target.value;
        
        // Auto update progress statuses based on confidence levels
        if (chapter.confidence === "mastered" || chapter.confidence === "strong") {
          chapter.status = "completed";
        } else if (chapter.confidence === "in-progress" || chapter.confidence === "needs-revision") {
          chapter.status = "in-progress";
        }
        
        saveState();
        renderSyllabusTracker();
        updateReadinessScore();
      });

      row.querySelector(".edit-chapter-btn").addEventListener("click", () => {
        openChapterModal("edit", subject, chapter.id);
      });

      row.querySelector(".delete-chapter-btn").addEventListener("click", () => {
        if (confirm(`Remove chapter "${chapter.chapter}"?`)) {
          appState.syllabus[subject] = appState.syllabus[subject].filter(c => c.id !== chapter.id);
          delete appState.revisionLoops[chapter.id];
          saveState();
          renderSyllabusTracker();
          updateReadinessScore();
          showToast("Chapter deleted.", "info");
        }
      });

      rowsContainer.appendChild(row);
    });

    // Inline add chapter button handler
    subjectCard.querySelector(".inline-add-btn").addEventListener("click", () => {
      openChapterModal("add", subject);
    });
  });
}

// Chapter add/edit modal managers
function openChapterModal(mode, subject = "", chapterId = "") {
  document.getElementById("chapterModalMode").value = mode;
  document.getElementById("chapterModalSubject").value = subject;
  document.getElementById("chapterModalId").value = chapterId;

  const titleEl = document.getElementById("chapterModalTitle");
  const nameInput = document.getElementById("chapterModalName");
  const weightInput = document.getElementById("chapterModalWeight");
  const confInput = document.getElementById("chapterModalConfidence");
  const notesInput = document.getElementById("chapterModalNotes");

  if (mode === "add") {
    titleEl.textContent = `Add Chapter to ${subject || 'Subject'}`;
    nameInput.value = "";
    weightInput.value = "1.0";
    confInput.value = "none";
    notesInput.value = "";
  } else {
    titleEl.textContent = `Edit Chapter (${subject})`;
    const chapter = appState.syllabus[subject].find(c => c.id === chapterId);
    if (chapter) {
      nameInput.value = chapter.chapter;
      weightInput.value = chapter.weight || 1.0;
      confInput.value = chapter.confidence || "none";
      notesInput.value = chapter.notes || "";
    }
  }

  const modal = new bootstrap.Modal(document.getElementById("chapterModal"));
  modal.show();
}

function saveChapterModal() {
  const mode = document.getElementById("chapterModalMode").value;
  const subject = document.getElementById("chapterModalSubject").value;
  const chapterId = document.getElementById("chapterModalId").value;

  const chapterName = document.getElementById("chapterModalName").value.trim();
  const weight = parseFloat(document.getElementById("chapterModalWeight").value) || 1.0;
  const confidence = document.getElementById("chapterModalConfidence").value;
  const notes = document.getElementById("chapterModalNotes").value.trim();

  if (!chapterName) {
    showToast("Please enter a chapter name.", "warning");
    return;
  }

  // Validate or assign subject if it was a custom global add
  let selectedSubject = subject;
  if (!selectedSubject) {
    // If not supplied, fallback to Mathematics
    selectedSubject = "Mathematics";
  }

  if (mode === "add") {
    const newId = `custom-ch-${Date.now()}`;
    const newCh = {
      id: newId,
      chapter: chapterName,
      status: (confidence === "strong" || confidence === "mastered") ? "completed" : (confidence === "none" ? "not-started" : "in-progress"),
      confidence: confidence,
      lastRevised: "",
      questionsPracticed: 0,
      testScore: null,
      weight: weight,
      notes: notes
    };
    appState.syllabus[selectedSubject].push(newCh);
    appState.revisionLoops[newId] = [false, false, false, false, false];
    showToast("New chapter added successfully.", "success");
  } else {
    const chapter = appState.syllabus[selectedSubject].find(c => c.id === chapterId);
    if (chapter) {
      chapter.chapter = chapterName;
      chapter.weight = weight;
      chapter.confidence = confidence;
      chapter.notes = notes;
      chapter.status = (confidence === "strong" || confidence === "mastered") ? "completed" : (confidence === "none" ? "not-started" : "in-progress");
      showToast("Chapter updated successfully.", "success");
    }
  }

  saveState();
  bootstrap.Modal.getInstance(document.getElementById("chapterModal")).hide();
  renderSyllabusTracker();
  updateReadinessScore();
  playSound("success");
}

// Render Revision Matrix View
function renderRevisionMatrix() {
  const container = document.getElementById("revisionMatrixBody");
  container.innerHTML = "";

  const filterSubject = document.getElementById("revisionSubjectFilter").value;
  
  Object.keys(appState.syllabus).forEach(subject => {
    if (filterSubject !== "all" && filterSubject !== subject) return;
    
    const chapters = appState.syllabus[subject];
    chapters.forEach(ch => {
      // Ensure loops data exists
      if (!appState.revisionLoops[ch.id]) {
        appState.revisionLoops[ch.id] = [false, false, false, false, false];
      }
      
      const loops = appState.revisionLoops[ch.id];
      const tr = document.createElement("tr");
      
      tr.innerHTML = `
        <td class="fw-bold" style="padding-left: 1.5rem;">${subject}</td>
        <td class="fw-semibold">${ch.chapter}</td>
        <td class="text-center"><button class="revision-checkbox ${loops[0] ? 'checked' : ''}" data-loop="0"></button></td>
        <td class="text-center"><button class="revision-checkbox ${loops[1] ? 'checked' : ''}" data-loop="1"></button></td>
        <td class="text-center"><button class="revision-checkbox ${loops[2] ? 'checked' : ''}" data-loop="2"></button></td>
        <td class="text-center"><button class="revision-checkbox ${loops[3] ? 'checked' : ''}" data-loop="3"></button></td>
        <td class="text-center"><button class="revision-checkbox ${loops[4] ? 'checked' : ''}" data-loop="4"></button></td>
      `;

      // Bind click listeners for checkboxes
      tr.querySelectorAll(".revision-checkbox").forEach(box => {
        box.addEventListener("click", () => {
          const loopIndex = parseInt(box.getAttribute("data-loop"));
          loops[loopIndex] = !loops[loopIndex];
          
          box.classList.toggle("checked");
          
          // Synthesis click
          playSound("click");
          
          // Update chapter revised date if marking a revision complete
          if (loops[loopIndex]) {
            ch.lastRevised = new Date().toLocaleDateString();
          }

          saveState();
          updateReadinessScore();
        });
      });

      container.appendChild(tr);
    });
  });
}

// Render Test Series cards
function renderTestSeriesList() {
  const container = document.getElementById("testsCardsContainer");
  container.innerHTML = "";

  const subject = document.getElementById("testSubjectFilter").value;
  if (!subject) return;

  const tests = TEST_BANK[subject] || [];

  if (tests.length === 0) {
    container.innerHTML = `
      <div class="col-12">
        <div class="empty-state-card">
          <i class="bi bi-journal-x empty-state-icon"></i>
          <h5>No Tests Available</h5>
          <p class="text-muted mb-0">Your first test is waiting. Let's build your confidence. 🚀</p>
        </div>
      </div>
    `;
    return;
  }

  tests.forEach((test) => {
    // Check if test was completed previously
    const records = appState.completedTests.filter(t => t.testId === test.id);
    const bestRecord = records.length > 0 ? Math.max(...records.map(r => r.percentage)) : null;

    const card = document.createElement("div");
    card.className = "col-md-6 col-lg-4";
    card.innerHTML = `
      <div class="custom-card h-100 d-flex flex-column justify-content-between">
        <div>
          <div class="card-title-bar">
            <span class="badge bg-primary bg-opacity-10 text-primary rounded-pill small">${test.timeLimit} Min Limit</span>
            ${bestRecord !== null ? `<span class="badge bg-success rounded-pill px-2">Best: ${bestRecord}%</span>` : `<span class="badge bg-secondary bg-opacity-10 text-secondary rounded-pill">Unattempted</span>`}
          </div>
          <h5 class="fw-bold mb-1">${test.name}</h5>
          <p class="text-muted small mb-3"><i class="bi bi-bookmark me-1"></i> ${test.topic}</p>
        </div>
        
        <div class="mt-3 border-top pt-3">
          <div class="d-flex justify-content-between align-items-center">
            <span class="small text-muted">${test.questions.length} Questions</span>
            <button class="btn btn-primary btn-sm rounded-pill px-3 start-test-btn" data-test-id="${test.id}" data-subject="${subject}">Start Test</button>
          </div>
        </div>
      </div>
    `;

    card.querySelector(".start-test-btn").addEventListener("click", () => {
      startMockTest(subject, test.id);
    });

    container.appendChild(card);
  });
}

// Mock Test Engine
function startMockTest(subject, testId) {
  const test = TEST_BANK[subject].find(t => t.id === testId);
  if (!test) return;

  activeTestState = {
    testId: testId,
    subject: subject,
    name: test.name,
    questions: JSON.parse(JSON.stringify(test.questions)), // deep copy to ensure modifications don't leak
    currentQuestionIndex: 0,
    answers: {},
    markedForReview: {},
    timeLeft: test.timeLimit * 60, // in seconds
    totalTime: test.timeLimit * 60
  };

  // Hide dashboard series container, reveal active screen
  document.getElementById("testSeriesDashboardView").style.display = "none";
  document.getElementById("activeExamModeView").style.display = "block";
  document.getElementById("testResultView").style.display = "none";

  // Render first question
  renderActiveQuestion();
  renderQuestionNavGrid();

  // Start Exam Timer
  clearInterval(activeTestState.timerInterval);
  activeTestState.timerInterval = setInterval(() => {
    activeTestState.timeLeft--;
    
    if (activeTestState.timeLeft <= 0) {
      clearInterval(activeTestState.timerInterval);
      submitActiveTest(true); // Auto submit
    } else {
      updateActiveTestTimer();
    }
  }, 1000);

  updateActiveTestTimer();
  showToast(`Started test: ${test.name}`, "info");
}

function updateActiveTestTimer() {
  const min = Math.floor(activeTestState.timeLeft / 60);
  const sec = activeTestState.timeLeft % 60;
  
  const displayStr = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  document.getElementById("examTimerDisplay").textContent = displayStr;

  // Change color to warn if under 2 minutes
  const badge = document.getElementById("examTimerBadge");
  if (activeTestState.timeLeft < 120) {
    badge.className = "px-3 py-2 bg-glow-danger border border-danger text-danger rounded-pill fw-bold animate-pulse";
  } else {
    badge.className = "px-3 py-2 bg-glow-primary border border-primary text-primary rounded-pill fw-bold";
  }
}

function renderActiveQuestion() {
  const idx = activeTestState.currentQuestionIndex;
  const q = activeTestState.questions[idx];

  document.getElementById("examActiveName").textContent = activeTestState.name;
  document.getElementById("examActiveSubject").textContent = activeTestState.subject;
  document.getElementById("questionNumberLabel").textContent = `Question ${idx + 1} of ${activeTestState.questions.length}`;
  document.getElementById("questionPriorityLabel").textContent = q.priority || "Practice";
  document.getElementById("questionText").textContent = q.question;

  const container = document.getElementById("questionOptionsContainer");
  container.innerHTML = "";

  q.options.forEach((opt, oIdx) => {
    const isSelected = activeTestState.answers[q.id] === oIdx;
    
    const optDiv = document.createElement("div");
    optDiv.className = `question-option ${isSelected ? 'selected' : ''}`;
    optDiv.innerHTML = `
      <input type="radio" name="active-q-opt" id="opt-${oIdx}" value="${oIdx}" ${isSelected ? 'checked' : ''}>
      <label class="form-check-label flex-grow-1" for="opt-${oIdx}">
        <span>${opt}</span>
      </label>
    `;

    optDiv.addEventListener("click", () => {
      activeTestState.answers[q.id] = oIdx;
      
      // Update check indicator
      optDiv.querySelector("input").checked = true;
      
      // Re-render choices to update selected background styling
      document.querySelectorAll(".question-option").forEach(el => el.classList.remove("selected"));
      optDiv.classList.add("selected");
      
      // Update navigation selectors
      renderQuestionNavGrid();
      playSound("click");
    });

    container.appendChild(optDiv);
  });

  // Toggle buttons
  document.getElementById("prevQuestionBtn").disabled = idx === 0;
  document.getElementById("nextQuestionBtn").disabled = idx === activeTestState.questions.length - 1;

  // Toggle mark badge
  const markBtn = document.getElementById("markForReviewBtn");
  if (activeTestState.markedForReview[q.id]) {
    markBtn.className = "btn btn-warning rounded-pill";
    markBtn.innerHTML = `<i class="bi bi-flag-fill me-1"></i> Flagged`;
  } else {
    markBtn.className = "btn btn-outline-warning rounded-pill";
    markBtn.innerHTML = `<i class="bi bi-flag me-1"></i> Mark for Review`;
  }
}

function renderQuestionNavGrid() {
  const grid = document.getElementById("questionNavigationGrid");
  grid.innerHTML = "";

  activeTestState.questions.forEach((q, idx) => {
    const isCurrent = activeTestState.currentQuestionIndex === idx;
    const isAnswered = activeTestState.answers[q.id] !== undefined;
    const isMarked = activeTestState.markedForReview[q.id] === true;

    let btnClass = "unanswered";
    if (isMarked) btnClass = "marked";
    else if (isAnswered) btnClass = "answered";
    
    const btn = document.createElement("button");
    btn.className = `btn btn-nav-question ${btnClass} ${isCurrent ? 'active' : ''}`;
    btn.textContent = idx + 1;

    btn.addEventListener("click", () => {
      activeTestState.currentQuestionIndex = idx;
      renderActiveQuestion();
    });

    grid.appendChild(btn);
  });
}

function navigateQuestion(direction) {
  const nextIdx = activeTestState.currentQuestionIndex + direction;
  if (nextIdx >= 0 && nextIdx < activeTestState.questions.length) {
    activeTestState.currentQuestionIndex = nextIdx;
    renderActiveQuestion();
    renderQuestionNavGrid();
  }
}

function markQuestionForReview() {
  const q = activeTestState.questions[activeTestState.currentQuestionIndex];
  activeTestState.markedForReview[q.id] = !activeTestState.markedForReview[q.id];
  renderActiveQuestion();
  renderQuestionNavGrid();
  playSound("click");
}

function submitActiveTest(isAuto = false) {
  if (!isAuto) {
    const totalQ = activeTestState.questions.length;
    const answeredQ = Object.keys(activeTestState.answers).length;
    if (answeredQ < totalQ) {
      if (!confirm(`You have answered only ${answeredQ} of ${totalQ} questions. Submit the test anyway?`)) {
        return;
      }
    }
  }

  // Clear timers
  clearInterval(activeTestState.timerInterval);

  // Evaluate scores
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  
  const wrongQuestions = [];

  activeTestState.questions.forEach(q => {
    const userAns = activeTestState.answers[q.id];
    if (userAns === undefined) {
      unansweredCount++;
    } else if (userAns === q.correct) {
      correctCount++;
    } else {
      incorrectCount++;
      // Log for mistake notebook addition
      wrongQuestions.push({
        question: q.question,
        userAns: q.options[userAns],
        correctAns: q.options[q.correct],
        topic: q.topic || activeTestState.name
      });
    }
  });

  const totalQuestions = activeTestState.questions.length;
  const percentage = Math.round((correctCount / totalQuestions) * 100);
  const timeUsedSeconds = activeTestState.totalTime - activeTestState.timeLeft;
  
  // Format elapsed time string
  const elapsedMin = Math.floor(timeUsedSeconds / 60);
  const elapsedSec = timeUsedSeconds % 60;
  const elapsedStr = `${elapsedMin}:${String(elapsedSec).padStart(2, '0')}`;

  // Log test result in local appState
  const newRecord = {
    testId: activeTestState.testId,
    subject: activeTestState.subject,
    name: activeTestState.name,
    score: percentage, // percentage
    percentage: percentage,
    date: new Date().toISOString(),
    correct: correctCount,
    incorrect: incorrectCount,
    unanswered: unansweredCount
  };
  
  appState.completedTests.push(newRecord);
  appState.questionsSolved += Object.keys(activeTestState.answers).length;
  
  // If incorrect answers exist, push them to the mistake notebook automatically!
  let newMistakesCount = 0;
  wrongQuestions.forEach(wq => {
    // Check if mistake already exists to increment count
    const exists = appState.mistakes.find(m => m.question === wq.question && !m.resolved);
    if (exists) {
      exists.repeatCount = (exists.repeatCount || 1) + 1;
    } else {
      appState.mistakes.push({
        id: `m-test-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        subject: activeTestState.subject,
        topic: wq.topic,
        question: wq.question,
        myAnswer: wq.userAns,
        correctAnswer: wq.correctAns,
        reason: "concept",
        resolved: false,
        repeatCount: 1,
        dateLogged: new Date().toLocaleDateString()
      });
      newMistakesCount++;
    }
  });

  saveState();

  // Render Result Screen
  document.getElementById("activeExamModeView").style.display = "none";
  document.getElementById("testResultView").style.display = "block";

  // Score details
  document.getElementById("resultPercentage").textContent = `${percentage}%`;
  document.getElementById("resCorrect").textContent = correctCount;
  document.getElementById("resIncorrect").textContent = incorrectCount;
  document.getElementById("resUnanswered").textContent = unansweredCount;
  document.getElementById("resTimeUsed").textContent = elapsedStr;

  // Grade message
  let gradeText = "Needs Revision 🔴";
  let advice = "Your score shows gaps in conceptual understanding. Go back to study guides, check mistakes, and try again.";
  if (percentage >= 80) {
    gradeText = "Mastered 🔵";
    advice = "Exceptional performance! You have high accuracy. Review details for full perfection.";
    playSound("success");
  } else if (percentage >= 60) {
    gradeText = "Satisfactory 🟡";
    advice = "Decent understanding. We advice reviewing the incorrect chapters to raise accuracy.";
  }

  document.getElementById("resultGradeText").textContent = gradeText;
  document.getElementById("resultEvaluationAdvice").textContent = advice;

  // Suggest weak topics if any wrong answers
  const recBox = document.getElementById("resultRecommendationBox");
  if (wrongQuestions.length > 0) {
    recBox.style.display = "block";
    const uniqueTopics = [...new Set(wrongQuestions.map(w => w.topic))];
    document.getElementById("resultRecommendationText").textContent = `Spend 30 minutes revising ${uniqueTopics.join(", ")} today.`;
  } else {
    recBox.style.display = "none";
  }

  // Synthesis Alert sound
  if (percentage >= 60) {
    playSound("success");
  } else {
    playSound("warning");
  }

  if (newMistakesCount > 0) {
    showToast(`${newMistakesCount} incorrect answers logged to Mistake Notebook.`, "warning");
  }

  // Clear active test state
  activeTestState.testId = null;
  updateReadinessScore();
}

function closeActiveTestResult() {
  document.getElementById("testSeriesDashboardView").style.display = "block";
  document.getElementById("testResultView").style.display = "none";
  renderTestSeriesList();
}

// Mistake Notebook operations
function renderMistakesList() {
  const container = document.getElementById("mistakesContainer");
  container.innerHTML = "";

  const subjectFilter = document.getElementById("mistakeSubjectFilter").value;
  const statusFilter = document.getElementById("mistakeStatusFilter").value;

  const filtered = appState.mistakes.filter(m => {
    if (subjectFilter !== "all" && m.subject !== subjectFilter) return false;
    if (statusFilter === "unresolved" && m.resolved) return false;
    if (statusFilter === "resolved" && !m.resolved) return false;
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state-card">
        <i class="bi bi-clipboard-check-fill empty-state-icon text-success"></i>
        <h5>Excellent! Keep your accuracy high.</h5>
        <p class="text-muted mb-0">No mistakes logged matching filters. Solve practice tests to audit understanding.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(m => {
    const item = document.createElement("div");
    item.className = `custom-card border-${m.resolved ? 'success' : 'danger'} py-3`;
    
    item.innerHTML = `
      <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
        <div>
          <span class="badge bg-secondary bg-opacity-10 text-secondary me-2">${m.subject}</span>
          <span class="small text-muted"><i class="bi bi-calendar-event me-1"></i> Logged: ${m.dateLogged || 'N/A'}</span>
          ${m.repeatCount > 1 ? `<span class="badge bg-danger rounded-pill ms-2 animate-pulse">Repeated ${m.repeatCount} times!</span>` : ''}
        </div>
        <button class="btn btn-sm btn-${m.resolved ? 'success' : 'outline-danger'} rounded-pill resolve-toggle-btn">
          ${m.resolved ? '<i class="bi bi-check2-circle"></i> Resolved' : 'Mark Resolved'}
        </button>
      </div>
      
      <h6 class="fw-bold mb-2">Q: ${m.question}</h6>
      
      <div class="row g-2 mb-3 bg-light p-2 rounded mx-0">
        <div class="col-6">
          <small class="text-muted d-block">My Answer</small>
          <span class="text-danger fw-semibold">${m.myAnswer || '—'}</span>
        </div>
        <div class="col-6">
          <small class="text-muted d-block">Correct Concept</small>
          <span class="text-success fw-semibold">${m.correctAnswer || '—'}</span>
        </div>
      </div>
      
      <div class="d-flex justify-content-between align-items-center flex-wrap">
        <span class="small text-muted">Reason: <strong class="text-capitalize">${m.reason || 'Silly mistake'}</strong></span>
        <button class="btn btn-sm text-danger p-0 border-0 delete-mistake-btn"><i class="bi bi-trash"></i> Remove Log</button>
      </div>
    `;

    // Toggle resolve state
    item.querySelector(".resolve-toggle-btn").addEventListener("click", () => {
      m.resolved = !m.resolved;
      saveState();
      playSound("click");
      renderMistakesList();
      updateReadinessScore();
      
      showToast(m.resolved ? "Mistake marked resolved." : "Mistake re-opened.", "info");
    });

    // Delete Log
    item.querySelector(".delete-mistake-btn").addEventListener("click", () => {
      if (confirm("Delete this mistake record permanently?")) {
        appState.mistakes = appState.mistakes.filter(x => x.id !== m.id);
        saveState();
        renderMistakesList();
        updateReadinessScore();
        showToast("Mistake removed.", "info");
      }
    });

    container.appendChild(item);
  });
}

function openMistakeModal() {
  document.getElementById("mistakeModalTopic").value = "";
  document.getElementById("mistakeModalQuestion").value = "";
  document.getElementById("mistakeModalMyAnswer").value = "";
  document.getElementById("mistakeModalCorrectAnswer").value = "";
  
  new bootstrap.Modal(document.getElementById("mistakeModal")).show();
}

function saveMistakeModal() {
  const subj = document.getElementById("mistakeModalSubject").value;
  const topic = document.getElementById("mistakeModalTopic").value.trim();
  const quest = document.getElementById("mistakeModalQuestion").value.trim();
  const myAns = document.getElementById("mistakeModalMyAnswer").value.trim();
  const corrAns = document.getElementById("mistakeModalCorrectAnswer").value.trim();
  const reason = document.getElementById("mistakeModalReason").value;

  if (!topic || !quest) {
    showToast("Please enter topic and question details.", "warning");
    return;
  }

  // Check duplicate
  const exists = appState.mistakes.find(m => m.question === quest && !m.resolved);
  if (exists) {
    exists.repeatCount = (exists.repeatCount || 1) + 1;
    showToast("Duplicate question found. Incrementing repeat counter.", "info");
  } else {
    appState.mistakes.push({
      id: `m-custom-${Date.now()}`,
      subject: subj,
      topic: topic,
      question: quest,
      myAnswer: myAns,
      correctAnswer: corrAns,
      reason: reason,
      resolved: false,
      repeatCount: 1,
      dateLogged: new Date().toLocaleDateString()
    });
    showToast("Mistake logged to notebook.", "success");
  }

  saveState();
  bootstrap.Modal.getInstance(document.getElementById("mistakeModal")).hide();
  renderMistakesList();
  updateReadinessScore();
  playSound("success");
}

// Focus Pomodoro Timer Module
function togglePomoTimer() {
  if (pomoTimerState.isRunning) {
    clearInterval(pomoTimerState.interval);
    pomoTimerState.isRunning = false;
    document.getElementById("pomoStartBtn").textContent = "Resume";
    document.getElementById("pomoStartBtn2").textContent = "Resume";
  } else {
    pomoTimerState.isRunning = true;
    document.getElementById("pomoStartBtn").textContent = "Pause";
    document.getElementById("pomoStartBtn2").textContent = "Pause";

    pomoTimerState.interval = setInterval(() => {
      pomoTimerState.timeLeft--;
      
      if (pomoTimerState.timeLeft <= 0) {
        clearInterval(pomoTimerState.interval);
        pomoTimerState.isRunning = false;
        
        // Timer complete sound
        playSound("success");
        
        if (pomoTimerState.type === "work") {
          appState.pomoSessionsToday++;
          incrementStreak();
          saveState();
          showToast("Great session! Time for a 5-minute break. ☕", "success");
          
          // Switch to break
          pomoTimerState.type = "break";
          pomoTimerState.timeLeft = 300; // 5 min
          pomoTimerState.totalDuration = 300;
          document.getElementById("pomoLabel").textContent = "Break Block";
          document.getElementById("pomoLabel").className = "badge bg-success rounded-pill";
        } else {
          showToast("Break completed. Time to study! 📚", "info");
          pomoTimerState.type = "work";
          pomoTimerState.timeLeft = 1500; // 25 min
          pomoTimerState.totalDuration = 1500;
          document.getElementById("pomoLabel").textContent = "Study Block";
          document.getElementById("pomoLabel").className = "badge bg-secondary rounded-pill";
        }
        
        resetPomoButtonUI();
        updatePomoDisplay();
        renderAllViews();
      } else {
        updatePomoDisplay();
      }
    }, 1000);
  }
}

function resetPomoTimer() {
  clearInterval(pomoTimerState.interval);
  pomoTimerState.isRunning = false;
  pomoTimerState.type = "work";
  pomoTimerState.timeLeft = 1500;
  pomoTimerState.totalDuration = 1500;
  
  document.getElementById("pomoLabel").textContent = "Study Block";
  document.getElementById("pomoLabel").className = "badge bg-secondary rounded-pill";
  
  resetPomoButtonUI();
  updatePomoDisplay();
}

function resetPomoButtonUI() {
  document.getElementById("pomoStartBtn").textContent = "Start";
  document.getElementById("pomoStartBtn2").textContent = "Start";
}

function updatePomoDisplay() {
  const min = Math.floor(pomoTimerState.timeLeft / 60);
  const sec = pomoTimerState.timeLeft % 60;
  const str = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  
  document.getElementById("pomoTimerDisplay").textContent = str;
  document.getElementById("pomoTimerDisplay2").textContent = str;
  
  // Update Sessions Counter
  document.getElementById("pomoCompletedLabel").textContent = `${appState.pomoSessionsToday} Sessions`;
  document.getElementById("pomoDurationLabel").textContent = pomoTimerState.type === "work" ? "25 Min" : "5 Min";
}

// Render Analytics & Charts
let progressChartInstance = null;
let strengthChartInstance = null;

function renderAnalyticsCharts() {
  // Update Cards
  document.getElementById("analyticsTotalQuestions").textContent = appState.questionsSolved;
  
  const testCount = appState.completedTests.length;
  let totalScoreSum = 0;
  appState.completedTests.forEach(t => {
    totalScoreSum += t.score;
  });
  const avg = testCount > 0 ? Math.round(totalScoreSum / testCount) : 0;
  document.getElementById("analyticsAvgScore").textContent = `${avg}%`;

  // Estimate Study Hours based on Pomodoro blocks + checklist rates (rough estimation)
  const hours = Math.round((appState.pomoSessionsToday * 0.4) + (appState.completedMissions * 0.3) + 1);
  document.getElementById("analyticsHoursStudied").textContent = hours;

  // Render Detailed table summary
  const tableBody = document.getElementById("analyticsTableBody");
  tableBody.innerHTML = "";

  let strongCount = 0;
  let weakCount = 0;
  let notStartedCount = 0;

  const subjectNames = Object.keys(appState.syllabus);
  const subjectProgressList = [];
  const subjectAvgTests = [];

  subjectNames.forEach(subj => {
    const chapters = appState.syllabus[subj];
    const totalCh = chapters.length;
    const completed = chapters.filter(c => c.status === "completed" || c.confidence === "mastered").length;
    const progressRate = totalCh > 0 ? Math.round((completed / totalCh) * 100) : 0;
    
    // Count loops
    let totalLoops = 0;
    let completedLoops = 0;
    chapters.forEach(ch => {
      totalLoops += 5;
      completedLoops += (appState.revisionLoops[ch.id] || []).filter(Boolean).length;
      
      // Update Strength Category counters
      if (ch.confidence === "mastered" || ch.confidence === "strong") strongCount++;
      else if (ch.confidence === "needs-revision" || ch.confidence === "in-progress") weakCount++;
      else notStartedCount++;
    });

    const revRate = totalLoops > 0 ? Math.round((completedLoops / totalLoops) * 100) : 0;

    const tests = appState.completedTests.filter(t => t.subject === subj);
    const avgScore = tests.length > 0 ? Math.round(tests.reduce((acc, cur) => acc + cur.score, 0) / tests.length) : null;
    
    subjectProgressList.push(progressRate);
    subjectAvgTests.push(avgScore || 0);

    let statusFlag = "Needs Attention 🔴";
    let flagClass = "text-danger";
    if (progressRate >= 80 && (avgScore === null || avgScore >= 70)) {
      statusFlag = "Well Prepared 🟢";
      flagClass = "text-success";
    } else if (progressRate >= 50) {
      statusFlag = "In Progress 🟡";
      flagClass = "text-warning";
    }

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="fw-semibold">${subj}</td>
      <td>${totalCh}</td>
      <td>${completed} Chapters (${progressRate}%)</td>
      <td>${revRate}% Loops</td>
      <td>${avgScore !== null ? `${avgScore}%` : 'Unattempted'}</td>
      <td class="${flagClass} fw-bold">${statusFlag}</td>
    `;
    tableBody.appendChild(tr);
  });

  // Render Chart.js
  const ctxProgress = document.getElementById("subjectProgressChart").getContext("2d");
  const ctxStrength = document.getElementById("strengthMeterChart").getContext("2d");

  // Destroy previous instances to prevent canvas flickering / memory leaks
  if (progressChartInstance) progressChartInstance.destroy();
  if (strengthChartInstance) strengthChartInstance.destroy();

  // Progress Bar chart
  progressChartInstance = new Chart(ctxProgress, {
    type: 'bar',
    data: {
      labels: subjectNames,
      datasets: [
        {
          label: 'Syllabus Complete %',
          data: subjectProgressList,
          backgroundColor: 'rgba(79, 70, 229, 0.65)',
          borderColor: 'rgb(79, 70, 229)',
          borderWidth: 1,
          borderRadius: 6
        },
        {
          label: 'Average Mock Score %',
          data: subjectAvgTests,
          backgroundColor: 'rgba(16, 185, 129, 0.65)',
          borderColor: 'rgb(16, 185, 129)',
          borderWidth: 1,
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          max: 100
        }
      }
    }
  });

  // Strength doughnut chart
  strengthChartInstance = new Chart(ctxStrength, {
    type: 'doughnut',
    data: {
      labels: ['Strong/Mastered', 'Weak/Review Needed', 'Not Started'],
      datasets: [{
        data: [strongCount, weakCount, notStartedCount],
        backgroundColor: [
          'rgba(16, 185, 129, 0.75)', // emerald success
          'rgba(245, 158, 11, 0.75)', // amber warning
          'rgba(239, 68, 68, 0.75)'  // crimson danger
        ],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom'
        }
      }
    }
  });
}

// Utility: Synthesize beep sound via HTML5 Web Audio API
function playSound(type) {
  if (!appState.soundEffectsEnabled) return;
  
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "click") {
      // Short click pluck
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } else if (type === "success") {
      // Double success chime
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.02, ctx.currentTime + 0.1);
      
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
      gain2.gain.setValueAtTime(0.15, ctx.currentTime + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.02, ctx.currentTime + 0.25);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
      osc2.start(ctx.currentTime + 0.1);
      osc2.stop(ctx.currentTime + 0.25);
    } else if (type === "warning") {
      // Lower danger alerts
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, ctx.currentTime); // A3
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (err) {
    console.warn("Web Audio API blocked by browser policy:", err);
  }
}

// Utility: Toast notifications
function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  
  let borderClass = "border-primary";
  let iconClass = "bi-info-circle text-primary";
  
  if (type === "success") {
    borderClass = "border-success";
    iconClass = "bi-check-circle-fill text-success";
  } else if (type === "warning") {
    borderClass = "border-warning";
    iconClass = "bi-exclamation-triangle-fill text-warning";
  } else if (type === "danger") {
    borderClass = "border-danger";
    iconClass = "bi-x-circle-fill text-danger";
  }

  const toast = document.createElement("div");
  toast.className = `toast-custom show ${borderClass}`;
  toast.innerHTML = `
    <i class="bi ${iconClass} fs-5"></i>
    <div>
      <p class="mb-0 small fw-bold">${message}</p>
    </div>
  `;

  container.appendChild(toast);

  // Auto remove
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 4000);
}
