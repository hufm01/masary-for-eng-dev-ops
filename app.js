/* ============================================
   JADWALI - Priority Management System
   Complete Application Logic & Feature Suite v3
   ============================================ */

// ==========================================
// DATA LAYER & CONFIGURATION
// ==========================================

const STORAGE_KEYS = {
    DAILY_TASKS: 'jadwali_daily_tasks',
    WEEKLY_GOALS: 'jadwali_weekly_goals',
    DAILY_HISTORY: 'jadwali_daily_history',
    WEEKLY_HISTORY: 'jadwali_weekly_history',
    TARGETS: 'jadwali_targets',
    STREAK: 'jadwali_streak',
    SETTINGS: 'jadwali_settings',
    WEEKLY_REVIEWS: 'jadwali_weekly_reviews',
    POMODORO_SESSIONS: 'jadwali_pomodoro_sessions',
    MONTHLY_GOALS: 'jadwali_monthly_goals',
    PLAN_SEED_VERSION: 'jadwali_plan_seed_version',
};

const CATEGORY_MAP = {
    'عمل': '💼',
    'دراسة': '📚',
    'صحة': '🏃',
    'شخصي': '🧘',
    'مالي': '💰',
    'اجتماعي': '👥',
};

const RANK_TIERS = [
    { name: 'مبتدئ', icon: '🥉', min: 0, max: 99, tier: 'beginner' },
    { name: 'نشيط', icon: '🥈', min: 100, max: 299, tier: 'active' },
    { name: 'مركّز', icon: '🥇', min: 300, max: 499, tier: 'focused' },
    { name: 'متقن', icon: '💎', min: 500, max: 799, tier: 'master' },
    { name: 'أسطوري', icon: '👑', min: 800, max: Infinity, tier: 'legend' },
];

const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTH_NAMES = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const MOTIVATIONAL_QUOTES = [
    "التركيز هو سر النجاح في أي مسعى. 🎯",
    "الوقت هو أثمن ما تملكه، فلا تهدره فيما لا يفيد. ⏳",
    "ابدأ بالمهام الأكثر أهمية وصعوبة، وسيكون بقية يومك أسهل. 🔥",
    "الإنتاجية ليست بكثرة الحركة، بل بتحقيق الأهداف الفعالة. 📈",
    "التخطيط ليومك يوفر نصف وقت التنفيذ. 🗓️",
    "الانضباط الذاتي هو الجسر بين الأهداف والإنجاز. 💎",
    "سر المضي قدماً هو البدء. 🚀",
    "تذكر دائماً لماذا بدأت؛ فالاستمرارية هي الفارق بين الحالم والناجح. 👑",
    "الفشل هو فرصة للبدء من جديد بذكاء أكبر. 💡",
    "النجاح ليس كبيراً، هو تراكم للنجاحات الصغيرة اليومية. ⭐"
];

const ALL_WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6];

// ==========================================
// UTILITY FUNCTIONS
// ==========================================

function getToday() {
    return formatDateKey(new Date());
}

function formatDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDateKey(value) {
    if (value instanceof Date) return new Date(value);
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const [year, month, day] = value.split('-').map(Number);
        return new Date(year, month - 1, day);
    }
    return new Date(value);
}

function getWeekKey(date = new Date()) {
    const d = parseDateKey(date);
    const day = d.getDay(); // 0 = Sunday
    const diff = d.getDate() - day;
    const weekStart = new Date(d.setDate(diff));
    return formatDateKey(weekStart);
}

function getMonthKey(date = new Date()) {
    date = parseDateKey(date);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function getWeekNumber(date = new Date()) {
    const d = parseDateKey(date);
    const start = new Date(d.getFullYear(), 0, 1);
    const diff = (d - start + ((start.getTimezoneOffset() - d.getTimezoneOffset()) * 60000)) / 86400000;
    return Math.ceil((diff + start.getDay() + 1) / 7);
}

function loadData(key, fallback = null) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// ==========================================
// STATE MANAGEMENT
// ==========================================

const state = {
    currentView: 'daily',
    selectedDate: null,   // Dynamic date selected in daily view
    editingTaskId: null,  // Task currently being edited in-place
    searchQuery: '',
    currentFilter: 'all',
    categoryFilter: 'all',
    pendingDelete: null,
    pendingDeleteTimer: null,
    taskReminderTimers: {},
    dailyTasks: [],
    weeklyGoals: [],
    dailyHistory: {},     // { "2026-05-24": { points: 20, tasksCompleted: 5 } }
    weeklyHistory: {},    // { "2026-05-19": { points: 120 } }
    targets: {
        daily: 30,
        weekly: 150,
        monthly: 600,
    },
    streak: {
        count: 0,
        lastActiveDate: null,
    },
};

const pomoState = {
    timer: null,
    duration: 25 * 60, // Default 25 min focus
    timeLeft: 25 * 60,
    isRunning: false,
    mode: 'work', // 'work', 'shortBreak', 'longBreak'
    sessionsCompleted: 0,
    
    // Ambient sound variables
    ambientType: 'none', // 'none', 'ocean', 'rain', 'lofi'
    ambientVolume: 0.5,
    ambientAudio: null, // HTML5 Audio for lofi/music
    audioContext: null, // Web Audio API Context for synthetics
    synthSource: null,
    synthFilter: null,
    synthGain: null,
    synthLfo: null,
};

function initState() {
    if (!state.selectedDate) {
        state.selectedDate = getToday();
    }
    const selectedDate = state.selectedDate;

    cleanupSeededData();

    // Spawn/clone recurring templates for selectedDate first
    spawnRecurringTasks();

    // Load daily tasks - filter to selected date only
    const allDailyTasks = loadData(STORAGE_KEYS.DAILY_TASKS, []);
    state.dailyTasks = allDailyTasks.filter(t => t.date === selectedDate);

    // Load weekly goals - filter to week of selected date
    const weekKey = getWeekKey(new Date(selectedDate));
    const allWeeklyGoals = loadData(STORAGE_KEYS.WEEKLY_GOALS, []);
    state.weeklyGoals = allWeeklyGoals.filter(g => g.weekKey === weekKey);

    // Load history
    state.dailyHistory = loadData(STORAGE_KEYS.DAILY_HISTORY, {});
    state.weeklyHistory = loadData(STORAGE_KEYS.WEEKLY_HISTORY, {});

    // Load targets
    const savedTargets = loadData(STORAGE_KEYS.TARGETS, null);
    if (savedTargets) state.targets = savedTargets;

    // Load streak
    const savedStreak = loadData(STORAGE_KEYS.STREAK, null);
    if (savedStreak) state.streak = savedStreak;

    // Load Pomodoro stats
    pomoState.sessionsCompleted = parseInt(localStorage.getItem(STORAGE_KEYS.POMODORO_SESSIONS)) || 0;
    const countDisplay = document.getElementById('pomoSessionCount');
    if (countDisplay) countDisplay.textContent = pomoState.sessionsCompleted;

    // Update streak logic
    updateStreak();

    // Init quote banner
    initQuote();
}

function getFirstMatchingDate(dateKey, days) {
    const d = parseDateKey(dateKey);
    for (let i = 0; i < 7; i++) {
        const candidate = new Date(d);
        candidate.setDate(d.getDate() + i);
        if (days.includes(candidate.getDay())) {
            return candidate.toISOString().split('T')[0];
        }
    }
    return dateKey;
}

// One-time cleanup: remove all previously auto-seeded career plan data
function cleanupSeededData() {
    const cleanupDone = localStorage.getItem('jadwali_seed_cleanup_done');
    if (cleanupDone) return;

    // Remove seeded daily tasks
    const allDailyTasks = loadData(STORAGE_KEYS.DAILY_TASKS, []);
    const cleanedDaily = allDailyTasks.filter(t => !t.planSeedKey);
    if (cleanedDaily.length !== allDailyTasks.length) {
        saveData(STORAGE_KEYS.DAILY_TASKS, cleanedDaily);
    }

    // Remove seeded weekly goals
    const allWeeklyGoals = loadData(STORAGE_KEYS.WEEKLY_GOALS, []);
    const cleanedWeekly = allWeeklyGoals.filter(g => !g.planSeedKey);
    if (cleanedWeekly.length !== allWeeklyGoals.length) {
        saveData(STORAGE_KEYS.WEEKLY_GOALS, cleanedWeekly);
    }

    // Remove seeded monthly goals
    const savedMonthlyGoals = loadData(STORAGE_KEYS.MONTHLY_GOALS, {});
    let monthlyChanged = false;
    Object.keys(savedMonthlyGoals).forEach(monthKey => {
        const before = savedMonthlyGoals[monthKey].length;
        savedMonthlyGoals[monthKey] = savedMonthlyGoals[monthKey].filter(g => !g.planSeedKey);
        if (savedMonthlyGoals[monthKey].length !== before) monthlyChanged = true;
        if (savedMonthlyGoals[monthKey].length === 0) {
            delete savedMonthlyGoals[monthKey];
        }
    });
    if (monthlyChanged) {
        saveData(STORAGE_KEYS.MONTHLY_GOALS, savedMonthlyGoals);
    }

    // Clean up seed version key
    localStorage.removeItem(STORAGE_KEYS.PLAN_SEED_VERSION);

    // Mark cleanup as done
    localStorage.setItem('jadwali_seed_cleanup_done', 'true');
}

function persistAll() {
    const selectedDate = state.selectedDate || getToday();
    
    // Merge selected date's tasks back to full storage
    const allDailyTasks = loadData(STORAGE_KEYS.DAILY_TASKS, []);
    const otherDays = allDailyTasks.filter(t => t.date !== selectedDate);
    saveData(STORAGE_KEYS.DAILY_TASKS, [...otherDays, ...state.dailyTasks]);

    // Merge this week's goals back to full storage
    const weekKey = getWeekKey(new Date(selectedDate));
    const allWeeklyGoals = loadData(STORAGE_KEYS.WEEKLY_GOALS, []);
    const otherWeeks = allWeeklyGoals.filter(g => g.weekKey !== weekKey);
    saveData(STORAGE_KEYS.WEEKLY_GOALS, [...otherWeeks, ...state.weeklyGoals]);

    saveData(STORAGE_KEYS.DAILY_HISTORY, state.dailyHistory);
    saveData(STORAGE_KEYS.WEEKLY_HISTORY, state.weeklyHistory);
    saveData(STORAGE_KEYS.TARGETS, state.targets);
    saveData(STORAGE_KEYS.STREAK, state.streak);
}

function updateStreak() {
    const today = getToday();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = yesterday.toISOString().split('T')[0];

    if (state.streak.lastActiveDate === today) {
        return;
    } else if (state.streak.lastActiveDate === yesterdayKey) {
        // Streak preserved
    } else if (state.streak.lastActiveDate && state.streak.lastActiveDate !== today) {
        state.streak.count = 0;
    }
}

function markTodayActive() {
    const today = getToday();
    if (state.streak.lastActiveDate !== today) {
        state.streak.count++;
        state.streak.lastActiveDate = today;
        persistAll();
    }
}

// ==========================================
// DAILY TASKS & RECURRENCE
// ==========================================

function spawnRecurringTasks() {
    const selectedDate = state.selectedDate || getToday();
    const d = new Date(selectedDate);
    const dayOfWeek = d.getDay();

    const allDailyTasks = loadData(STORAGE_KEYS.DAILY_TASKS, []);
    
    // Find template tasks
    const templates = allDailyTasks.filter(t => t.recurring && !t.recurringParentId);

    let spawnedAny = false;

    templates.forEach(tpl => {
        if (tpl.recurringDays && tpl.recurringDays.includes(dayOfWeek)) {
            const alreadyExists = allDailyTasks.some(t => t.recurringParentId === tpl.id && t.date === selectedDate);
            const isTemplateOnDate = tpl.date === selectedDate;

            if (!alreadyExists && !isTemplateOnDate) {
                const clonedTask = {
                    id: generateId(),
                    name: tpl.name,
                    priority: tpl.priority,
                    category: tpl.category,
                    time: tpl.time || null,
                    notes: tpl.notes || '',
                    completed: false,
                    date: selectedDate,
                    createdAt: Date.now(),
                    urgent: !!tpl.urgent,
                    recurring: true,
                    recurringDays: tpl.recurringDays,
                    recurringParentId: tpl.id,
                    subtasks: (tpl.subtasks || []).map(s => ({ id: generateId(), name: s.name, completed: false }))
                };
                allDailyTasks.push(clonedTask);
                spawnedAny = true;
            }
        }
    });

    if (spawnedAny) {
        saveData(STORAGE_KEYS.DAILY_TASKS, allDailyTasks);
    }
}

function toggleRecurringDays() {
    const isChecked = document.getElementById('dailyTaskRecurring').checked;
    const container = document.getElementById('recurringDaysContainer');
    if (container) {
        container.style.display = isChecked ? 'flex' : 'none';
    }
}

function addDailyTask(name, priority, category, time, urgent = false, recurring = false, recurringDays = []) {
    const selectedDate = state.selectedDate || getToday();
    const task = {
        id: generateId(),
        name,
        priority: parseInt(priority),
        category,
        time: time || null,
        notes: document.getElementById('dailyTaskNotes')?.value.trim() || '',
        completed: false,
        date: selectedDate,
        createdAt: Date.now(),
        urgent: !!urgent,
        recurring: !!recurring,
        recurringDays: recurringDays,
        recurringParentId: null,
        subtasks: [] // Initialize empty subtasks
    };
    
    state.dailyTasks.push(task);
    state.dailyTasks.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.priority - a.priority;
    });
    
    persistAll();
    scheduleTaskReminder(task);
    return task;
}

function toggleDailyTask(taskId) {
    const task = state.dailyTasks.find(t => t.id === taskId);
    if (!task) return null;

    task.completed = !task.completed;

    // Auto-complete subtasks if task is completed
    if (task.completed && task.subtasks) {
        task.subtasks.forEach(s => s.completed = true);
    } else if (!task.completed && task.subtasks) {
        // Un-complete subtasks if task is marked incomplete (optional, but clean)
        task.subtasks.forEach(s => s.completed = false);
    }

    updateDailyHistory();

    if (task.completed) {
        markTodayActive();
    }

    state.dailyTasks.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.priority - a.priority;
    });

    persistAll();
    if (task.completed) {
        clearTaskReminder(task.id);
    } else {
        scheduleTaskReminder(task);
    }
    return task;
}

function deleteDailyTask(taskId) {
    clearTaskReminder(taskId);
    state.dailyTasks = state.dailyTasks.filter(t => t.id !== taskId);
    updateDailyHistory();
    persistAll();
}

function restoreDailyTask(task) {
    if (!task) return;
    state.dailyTasks.push(task);
    state.dailyTasks.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.priority - a.priority;
    });
    updateDailyHistory();
    persistAll();
    scheduleTaskReminder(task);
}

function updateDailyHistory() {
    const selectedDate = state.selectedDate || getToday();
    const completedTasks = state.dailyTasks.filter(t => t.completed);
    const points = completedTasks.reduce((sum, t) => sum + t.priority, 0);

    state.dailyHistory[selectedDate] = {
        points,
        tasksCompleted: completedTasks.length,
        totalTasks: state.dailyTasks.length,
    };

    const weekKey = getWeekKey(new Date(selectedDate));
    const weekPoints = getWeeklyDailyPoints(selectedDate);
    state.weeklyHistory[weekKey] = { points: weekPoints };
}

function getDailyStats() {
    const completed = state.dailyTasks.filter(t => t.completed);
    const pending = state.dailyTasks.filter(t => !t.completed);
    const points = completed.reduce((sum, t) => sum + t.priority, 0);
    const total = state.dailyTasks.length;
    const progress = total > 0 ? Math.round((completed.length / total) * 100) : 0;

    return { completed: completed.length, pending: pending.length, points, progress, total };
}

// ==========================================
// SUBTASKS LOGIC
// ==========================================

function handleAddSubtask(event, taskId) {
    event.preventDefault();
    const form = event.target;
    const input = form.querySelector('.subtask-input');
    const name = input.value.trim();
    if (!name) return;

    const task = state.dailyTasks.find(t => t.id === taskId);
    if (!task) return;

    if (!task.subtasks) task.subtasks = [];
    task.subtasks.push({
        id: generateId(),
        name: name,
        completed: false
    });

    // If task was completed, adding a new incomplete subtask should un-complete it
    task.completed = false;

    input.value = '';
    updateDailyHistory();
    persistAll();
    renderAll();
    showToast('🧩 تمت إضافة الخطوة الفرعية', 'success');
}

function handleToggleSubtask(taskId, subtaskId) {
    const task = state.dailyTasks.find(t => t.id === taskId);
    if (!task || !task.subtasks) return;

    const sub = task.subtasks.find(s => s.id === subtaskId);
    if (!sub) return;

    sub.completed = !sub.completed;

    // Auto-complete parent task if all subtasks are checked
    const allDone = task.subtasks.every(s => s.completed);
    if (allDone && task.subtasks.length > 0) {
        task.completed = true;
        markTodayActive();
        showToast('🏆 أحسنت! اكتملت المهمة بالكامل لتكامل خطواتها', 'reward');
    } else {
        task.completed = false;
    }

    updateDailyHistory();
    persistAll();
    renderAll();
}

function handleDeleteSubtask(taskId, subtaskId) {
    const task = state.dailyTasks.find(t => t.id === taskId);
    if (!task || !task.subtasks) return;

    task.subtasks = task.subtasks.filter(s => s.id !== subtaskId);

    // Recheck completion
    const allDone = task.subtasks.every(s => s.completed);
    if (allDone && task.subtasks.length > 0) {
        task.completed = true;
    }

    updateDailyHistory();
    persistAll();
    renderAll();
    showToast('🗑️ تم حذف الخطوة الفرعية', '');
}

// ==========================================
// IN-PLACE EDITING LOGIC
// ==========================================

function handleEnableTaskEdit(taskId) {
    state.editingTaskId = taskId;
    renderAll();
}

function handleCancelTaskEdit() {
    state.editingTaskId = null;
    renderAll();
}

function handleSaveTaskEdit(event, taskId) {
    event.preventDefault();
    const task = state.dailyTasks.find(t => t.id === taskId);
    if (!task) return;

    const newName = document.getElementById(`editTaskName-${taskId}`).value.trim();
    const newPriority = parseInt(document.getElementById(`editTaskPriority-${taskId}`).value);
    const newCategory = document.getElementById(`editTaskCategory-${taskId}`).value;
    const newTime = document.getElementById(`editTaskTime-${taskId}`).value || null;
    const newNotes = document.getElementById(`editTaskNotes-${taskId}`)?.value.trim() || '';

    if (!newName) return;

    task.name = newName;
    task.priority = newPriority;
    task.category = newCategory;
    task.time = newTime;
    task.notes = newNotes;

    state.editingTaskId = null;
    
    // Sort tasks in case priority changed
    state.dailyTasks.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.priority - a.priority;
    });

    updateDailyHistory();
    persistAll();
    scheduleTaskReminder(task);
    renderAll();
    showToast('✏️ تم حفظ تعديل المهمة بنجاح', 'success');
}

function handleSaveGoalEdit(event, goalId) {
    event.preventDefault();
    const goal = state.weeklyGoals.find(g => g.id === goalId);
    if (!goal) return;

    const newName = document.getElementById(`editGoalName-${goalId}`).value.trim();
    const newPriority = parseInt(document.getElementById(`editGoalPriority-${goalId}`).value);

    if (!newName) return;

    goal.name = newName;
    goal.priority = newPriority;

    state.editingTaskId = null;

    state.weeklyGoals.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.priority - a.priority;
    });

    persistAll();
    renderAll();
    showToast('✏️ تم حفظ تعديل الهدف الأسبوعي', 'success');
}

// ==========================================
// WEEKLY GOALS
// ==========================================

function addWeeklyGoal(name, priority) {
    const selectedDate = state.selectedDate || getToday();
    const goal = {
        id: generateId(),
        name,
        priority: parseInt(priority),
        completed: false,
        weekKey: getWeekKey(new Date(selectedDate)),
        createdAt: Date.now(),
    };
    state.weeklyGoals.push(goal);
    state.weeklyGoals.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.priority - a.priority;
    });
    persistAll();
    return goal;
}

function toggleWeeklyGoal(goalId) {
    const goal = state.weeklyGoals.find(g => g.id === goalId);
    if (!goal) return null;

    goal.completed = !goal.completed;

    state.weeklyGoals.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.priority - a.priority;
    });

    persistAll();
    return goal;
}

function deleteWeeklyGoal(goalId) {
    state.weeklyGoals = state.weeklyGoals.filter(g => g.id !== goalId);
    persistAll();
}

function getWeeklyDailyPoints(selectedDate = state.selectedDate || getToday()) {
    const weekStart = new Date(getWeekKey(new Date(selectedDate)));
    let total = 0;
    for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        const key = d.toISOString().split('T')[0];
        if (state.dailyHistory[key]) {
            total += state.dailyHistory[key].points;
        }
    }
    return total;
}

function getWeeklyGoalPoints() {
    return state.weeklyGoals
        .filter(g => g.completed)
        .reduce((sum, g) => sum + g.priority, 0);
}

function getWeeklyTotalPoints() {
    return getWeeklyDailyPoints() + getWeeklyGoalPoints();
}

function getWeeklyStats() {
    const totalPoints = getWeeklyTotalPoints();
    const selectedDate = state.selectedDate || getToday();
    const weekStart = new Date(getWeekKey(new Date(selectedDate)));
    const today = new Date();
    const dayOfWeek = today.getDay();
    const daysElapsed = Math.max(1, dayOfWeek + 1);
    const avgPoints = Math.round(totalPoints / daysElapsed);

    let bestDay = '--';
    let bestPoints = 0;
    for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        const key = d.toISOString().split('T')[0];
        if (state.dailyHistory[key] && state.dailyHistory[key].points > bestPoints) {
            bestPoints = state.dailyHistory[key].points;
            bestDay = DAY_NAMES[d.getDay()];
        }
    }

    return { totalPoints, avgPoints, bestDay };
}

// ==========================================
// MONTHLY STATS
// ==========================================

function getMonthlyStats() {
    const selectedDate = state.selectedDate || getToday();
    const refDate = new Date(selectedDate);
    const monthKey = getMonthKey(refDate);
    const year = refDate.getFullYear();
    const month = refDate.getMonth();

    let totalPoints = 0;
    let tasksDone = 0;
    const categoryBreakdown = {};

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (state.dailyHistory[dateKey]) {
            totalPoints += state.dailyHistory[dateKey].points;
            tasksDone += state.dailyHistory[dateKey].tasksCompleted || 0;
        }
    }

    const allWeeklyGoals = loadData(STORAGE_KEYS.WEEKLY_GOALS, []);
    allWeeklyGoals.forEach(goal => {
        if (goal.completed) {
            const goalDate = new Date(goal.weekKey);
            if (goalDate.getFullYear() === year && goalDate.getMonth() === month) {
                totalPoints += goal.priority;
            }
        }
    });

    const allDailyTasks = loadData(STORAGE_KEYS.DAILY_TASKS, []);
    allDailyTasks.forEach(task => {
        if (task.date && task.date.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)) {
            if (task.completed) {
                const cat = task.category || 'شخصي';
                if (!categoryBreakdown[cat]) {
                    categoryBreakdown[cat] = { points: 0, count: 0 };
                }
                categoryBreakdown[cat].points += task.priority;
                categoryBreakdown[cat].count++;
            }
        }
    });

    const rank = RANK_TIERS.find(r => totalPoints >= r.min && totalPoints <= r.max) || RANK_TIERS[0];

    return {
        monthLabel: MONTH_NAMES[month] + ' ' + year,
        totalPoints,
        tasksDone,
        rank,
        categoryBreakdown,
    };
}

function getCurrentMonthGoals() {
    const selectedDate = state.selectedDate || getToday();
    const monthKey = getMonthKey(new Date(selectedDate));
    const allMonthlyGoals = loadData(STORAGE_KEYS.MONTHLY_GOALS, {});
    return {
        monthKey,
        goals: allMonthlyGoals[monthKey] || [],
    };
}

function toggleMonthlyGoal(goalId) {
    const { monthKey, goals } = getCurrentMonthGoals();
    const goal = goals.find(g => g.id === goalId);
    if (!goal) return null;

    goal.completed = !goal.completed;
    const allMonthlyGoals = loadData(STORAGE_KEYS.MONTHLY_GOALS, {});
    allMonthlyGoals[monthKey] = goals;
    saveData(STORAGE_KEYS.MONTHLY_GOALS, allMonthlyGoals);
    return goal;
}

function getWeeksInMonth() {
    const selectedDate = state.selectedDate || getToday();
    const refDate = new Date(selectedDate);
    const year = refDate.getFullYear();
    const month = refDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const weeks = [];

    let current = new Date(firstDay);
    let weekNum = 1;

    while (current <= lastDay) {
        const weekStartKey = getWeekKey(current);
        const weekData = state.weeklyHistory[weekStartKey] || { points: 0 };
        const isCurrentWeek = weekStartKey === getWeekKey(refDate);

        weeks.push({
            label: `الأسبوع ${weekNum}`,
            points: weekData.points,
            isCurrent: isCurrentWeek,
        });

        current.setDate(current.getDate() + 7);
        weekNum++;
    }

    return weeks;
}

// ==========================================
// INTERACTIVE MONTHLY GRID (GITHUB STYLE)
// ==========================================

function renderMonthlyGrid() {
    const container = document.getElementById('monthlyGridContainer');
    if (!container) return;

    const selectedDate = state.selectedDate || getToday();
    const refDate = new Date(selectedDate);
    const year = refDate.getFullYear();
    const month = refDate.getMonth();
    
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    let cellsHtml = '';

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        const dayPoints = state.dailyHistory[dateKey]?.points || 0;
        
        // Intensity scaling
        let intensity = 0;
        if (dayPoints >= 46) intensity = 4;
        else if (dayPoints >= 26) intensity = 3;
        else if (dayPoints >= 11) intensity = 2;
        else if (dayPoints >= 1) intensity = 1;

        cellsHtml += `
            <div class="grid-day-cell" data-intensity="${intensity}" 
                 title="${dateKey}: ${dayPoints} نقطة" 
                 onclick="handleGridCellClick('${dateKey}')">
                ${dayNum}
            </div>
        `;
    }

    container.innerHTML = cellsHtml;
}

function handleGridCellClick(dateKey) {
    jumpToDate(dateKey);
    // Switch to daily tab to view clicked day tasks
    const dailyTab = document.getElementById('tab-daily');
    if (dailyTab) {
        dailyTab.click();
    }
}

// ==========================================
// DATE NAVIGATION
// ==========================================

function navigateDay(direction) {
    const current = parseDateKey(state.selectedDate || getToday());
    current.setDate(current.getDate() + direction);
    state.selectedDate = formatDateKey(current);
    
    persistAll();
    initState();
    renderAll();
}

function jumpToDate(value) {
    if (!value) return;
    state.selectedDate = value;
    
    persistAll();
    initState();
    renderAll();
}

function goToToday() {
    state.selectedDate = getToday();
    
    persistAll();
    initState();
    renderAll();
}

// ==========================================
// EISENHOWER MATRIX
// ==========================================

function renderEisenhowerMatrix() {
    const q1Container = document.getElementById('eisenQ1Tasks');
    const q2Container = document.getElementById('eisenQ2Tasks');
    const q3Container = document.getElementById('eisenQ3Tasks');
    const q4Container = document.getElementById('eisenQ4Tasks');

    if (!q1Container || !q2Container || !q3Container || !q4Container) return;

    const q1Tasks = [];
    const q2Tasks = [];
    const q3Tasks = [];
    const q4Tasks = [];

    state.dailyTasks.forEach(task => {
        const isImportant = task.priority >= 3;
        const isUrgent = task.urgent === true;

        if (isImportant && isUrgent) {
            q1Tasks.push(task);
        } else if (isImportant && !isUrgent) {
            q2Tasks.push(task);
        } else if (!isImportant && isUrgent) {
            q3Tasks.push(task);
        } else {
            q4Tasks.push(task);
        }
    });

    const renderQuadrant = (tasks, container, emptyMsg) => {
        if (tasks.length === 0) {
            container.innerHTML = `<div class="empty-state-sub" style="text-align:center; padding: 15px; opacity:0.5;">${emptyMsg}</div>`;
            return;
        }
        container.innerHTML = tasks.map(task => `
            <div class="quadrant-task-item ${task.completed ? 'completed' : ''}">
                <div class="qt-checkbox ${task.completed ? 'checked' : ''}" onclick="handleToggleDailyTask('${task.id}')"></div>
                <span class="qt-name">${escapeHtml(task.name)}</span>
                <span class="qt-points">⭐ ${task.priority}</span>
            </div>
        `).join('');
    };

    renderQuadrant(q1Tasks, q1Container, 'لا توجد مهام حرجة وعاجلة');
    renderQuadrant(q2Tasks, q2Container, 'لا توجد مهام مهمة غير عاجلة');
    renderQuadrant(q3Tasks, q3Container, 'لا توجد مهام عاجلة غير مهمة');
    renderQuadrant(q4Tasks, q4Container, 'لا توجد مهام غير مهمة وغير عاجلة');
}

// ==========================================
// POMODORO TIMER & AMBIENT SOUNDS
// ==========================================

function togglePomodoro() {
    const modal = document.getElementById('pomodoroModal');
    if (modal) {
        modal.classList.toggle('show');
    }
}

function setPomodoroMode(mode, minutes) {
    if (pomoState.timer) {
        clearInterval(pomoState.timer);
        pomoState.timer = null;
    }
    pomoState.isRunning = false;
    pomoState.mode = mode;
    pomoState.duration = minutes * 60;
    pomoState.timeLeft = minutes * 60;
    
    document.querySelectorAll('.pomo-mode-btn').forEach(btn => {
        btn.classList.remove('active');
        const clickAttr = btn.getAttribute('onclick') || '';
        if (clickAttr.includes(`'${mode}'`)) {
            btn.classList.add('active');
        }
    });

    const label = document.getElementById('pomodoroPhaseLabel');
    if (label) {
        if (mode === 'work') label.textContent = 'وقت التركيز 🧠';
        else if (mode === 'shortBreak') label.textContent = 'استراحة قصيرة ☕';
        else if (mode === 'longBreak') label.textContent = 'استراحة طويلة 🌿';
    }

    const startBtn = document.getElementById('pomoStartBtn');
    const pauseBtn = document.getElementById('pomoPauseBtn');
    if (startBtn) startBtn.style.display = 'block';
    if (pauseBtn) pauseBtn.style.display = 'none';

    // Stop ambient noise momentarily
    stopAmbientSound();

    updatePomodoroUI();
}

function startPomodoro() {
    if (pomoState.isRunning) return;
    pomoState.isRunning = true;

    const startBtn = document.getElementById('pomoStartBtn');
    const pauseBtn = document.getElementById('pomoPauseBtn');
    if (startBtn) startBtn.style.display = 'none';
    if (pauseBtn) pauseBtn.style.display = 'block';

    const fab = document.getElementById('pomodoroFab');
    if (fab) fab.classList.add('active');

    // Trigger Ambient sounds if configured
    playAmbientSound();

    pomoState.timer = setInterval(() => {
        pomoState.timeLeft--;
        updatePomodoroUI();

        if (pomoState.timeLeft <= 0) {
            clearInterval(pomoState.timer);
            pomoState.timer = null;
            pomoState.isRunning = false;
            stopAmbientSound();
            handlePomodoroComplete();
        }
    }, 1000);
}

function pausePomodoro() {
    if (!pomoState.isRunning) return;
    pomoState.isRunning = false;
    clearInterval(pomoState.timer);
    pomoState.timer = null;

    const startBtn = document.getElementById('pomoStartBtn');
    const pauseBtn = document.getElementById('pomoPauseBtn');
    if (startBtn) startBtn.style.display = 'block';
    if (pauseBtn) pauseBtn.style.display = 'none';

    stopAmbientSound();
}

function resetPomodoro() {
    pausePomodoro();
    pomoState.timeLeft = pomoState.duration;
    updatePomodoroUI();
    const fab = document.getElementById('pomodoroFab');
    if (fab) fab.classList.remove('active');
}

function updatePomodoroUI() {
    const minutes = Math.floor(pomoState.timeLeft / 60);
    const seconds = pomoState.timeLeft % 60;
    const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    
    const display = document.getElementById('pomodoroDisplay');
    const fabTimer = document.getElementById('fabTimer');
    if (display) display.textContent = formattedTime;
    if (fabTimer) fabTimer.textContent = formattedTime;

    const ring = document.getElementById('pomoRing');
    if (ring) {
        const circumference = 565.48;
        const offset = circumference - (pomoState.timeLeft / pomoState.duration) * circumference;
        ring.style.strokeDashoffset = offset;
    }

    const fab = document.getElementById('pomodoroFab');
    if (fab) {
        if (pomoState.isRunning) {
            fab.classList.add('active');
        } else if (pomoState.timeLeft === pomoState.duration) {
            fab.classList.remove('active');
        }
    }
}

// ==========================================
// NATIVE FOCUS SOUNDSCAPES CONTROLLER
// ==========================================

function setAmbientSound(soundType) {
    stopAmbientSound();
    pomoState.ambientType = soundType;

    // Toggle active state classes on sound buttons
    const btnIds = { none: 'btnSoundNone', ocean: 'btnSoundOcean', rain: 'btnSoundRain', lofi: 'btnSoundLofi' };
    Object.entries(btnIds).forEach(([type, id]) => {
        const btn = document.getElementById(id);
        if (btn) {
            if (type === soundType) btn.classList.add('active');
            else btn.classList.remove('active');
        }
    });

    // Toggle volume control slider visibility
    const volContainer = document.getElementById('volumeControlContainer');
    if (volContainer) {
        volContainer.style.display = soundType === 'none' ? 'none' : 'flex';
    }

    // Auto-play if Pomodoro is currently active
    if (pomoState.isRunning) {
        playAmbientSound();
    }
}

function adjustAmbientVolume(val) {
    const volume = parseFloat(val);
    pomoState.ambientVolume = volume;

    // Update active gains
    if (pomoState.synthGain) {
        pomoState.synthGain.gain.setValueAtTime(volume * (pomoState.ambientType === 'ocean' ? 0.4 : 0.25), pomoState.audioContext.currentTime);
    }
    if (pomoState.ambientAudio) {
        pomoState.ambientAudio.volume = volume;
    }
}

function playAmbientSound() {
    stopAmbientSound();
    if (pomoState.ambientType === 'none') return;

    if (pomoState.ambientType === 'ocean' || pomoState.ambientType === 'rain') {
        // PROCEDURAL DIGITAL SYNTHESIS (100% Offline & Pure)
        try {
            const audioCtx = pomoState.audioContext || new (window.AudioContext || window.webkitAudioContext)();
            pomoState.audioContext = audioCtx;

            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }

            const bufferSize = 2 * audioCtx.sampleRate;
            const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
            const output = noiseBuffer.getChannelData(0);

            if (pomoState.ambientType === 'ocean') {
                // Procedural Brown Noise Waves
                let lastOut = 0.0;
                for (let i = 0; i < bufferSize; i++) {
                    const white = Math.random() * 2 - 1;
                    output[i] = (lastOut + (0.02 * white)) / 1.02;
                    lastOut = output[i];
                    output[i] *= 3.5;
                }
            } else {
                // Procedural White/Pink Noise Rain pitter-patter
                for (let i = 0; i < bufferSize; i++) {
                    output[i] = Math.random() * 2 - 1;
                }
            }

            const source = audioCtx.createBufferSource();
            source.buffer = noiseBuffer;
            source.loop = true;

            const filter = audioCtx.createBiquadFilter();
            const gain = audioCtx.createGain();

            if (pomoState.ambientType === 'ocean') {
                filter.type = 'lowpass';
                filter.frequency.value = 350;
                gain.gain.value = pomoState.ambientVolume * 0.4;

                // Modulate waves using low-frequency sweep (LFO)
                const lfo = audioCtx.createOscillator();
                lfo.frequency.value = 0.13; // Wave swells every ~7.6 seconds
                const lfoGain = audioCtx.createGain();
                lfoGain.gain.value = 240; // modulate filter by +/-240Hz

                lfo.connect(lfoGain);
                lfoGain.connect(filter.frequency);
                lfo.start();
                pomoState.synthLfo = lfo;
            } else {
                // Rain Bandpass filtration
                filter.type = 'bandpass';
                filter.frequency.value = 1300;
                filter.Q.value = 1.2;
                gain.gain.value = pomoState.ambientVolume * 0.25;
            }

            source.connect(filter);
            filter.connect(gain);
            gain.connect(audioCtx.destination);
            source.start(0);

            pomoState.synthSource = source;
            pomoState.synthFilter = filter;
            pomoState.synthGain = gain;

        } catch (err) {
            console.error('Procedural audio synth blocked or failed:', err);
        }
    } else if (pomoState.ambientType === 'lofi') {
        // High speed loops (Lo-Fi piano music)
        try {
            if (!pomoState.ambientAudio) {
                pomoState.ambientAudio = new Audio('https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3');
                pomoState.ambientAudio.loop = true;
            }
            pomoState.ambientAudio.volume = pomoState.ambientVolume;
            pomoState.ambientAudio.play();
        } catch (err) {
            console.error('Lo-Fi loop play failed:', err);
        }
    }
}

function stopAmbientSound() {
    // 1. Terminate procedural synthesizers
    if (pomoState.synthSource) {
        try { pomoState.synthSource.stop(); } catch {}
        pomoState.synthSource = null;
    }
    if (pomoState.synthLfo) {
        try { pomoState.synthLfo.stop(); } catch {}
        pomoState.synthLfo = null;
    }
    pomoState.synthFilter = null;
    pomoState.synthGain = null;

    // 2. Stop HTML5 looping music
    if (pomoState.ambientAudio) {
        pomoState.ambientAudio.pause();
    }
}

// ==========================================
// AUDIO SYNTHESIS: COMPLETION CHIME
// ==========================================

function playChime() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        const osc1 = audioCtx.createOscillator();
        const gain1 = audioCtx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(659.25, audioCtx.currentTime); // E5
        gain1.gain.setValueAtTime(0, audioCtx.currentTime);
        gain1.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + 0.1);
        gain1.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8);
        osc1.connect(gain1);
        gain1.connect(audioCtx.destination);
        osc1.start(audioCtx.currentTime);
        osc1.stop(audioCtx.currentTime + 0.8);

        setTimeout(() => {
            const osc2 = audioCtx.createOscillator();
            const gain2 = audioCtx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(880.00, audioCtx.currentTime); // A5
            gain2.gain.setValueAtTime(0, audioCtx.currentTime);
            gain2.gain.linearRampToValueAtTime(0.3, audioCtx.currentTime + 0.1);
            gain2.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8);
            osc2.connect(gain2);
            gain2.connect(audioCtx.destination);
            osc2.start(audioCtx.currentTime);
            osc2.stop(audioCtx.currentTime + 0.8);
        }, 150);
    } catch (e) {
        console.warn('Web Audio not supported.', e);
    }
}

function handlePomodoroComplete() {
    playChime();
    
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification("مؤقت بومودورو 🍅", {
            body: pomoState.mode === 'work' ? "عمل ممتاز! انتهت جلسة التركيز، خذ قسطاً من الراحة." : "انتهت الاستراحة! فلنعد بتركيز وقوة.",
            icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23ef4444' d='M12,2A10,10,0,1,0,22,12,10,10,0,0,0,12,2Z'/%3E%3C/svg%3E"
        });
    }

    if (pomoState.mode === 'work') {
        pomoState.sessionsCompleted++;
        localStorage.setItem(STORAGE_KEYS.POMODORO_SESSIONS, pomoState.sessionsCompleted);
        const countDisplay = document.getElementById('pomoSessionCount');
        if (countDisplay) countDisplay.textContent = pomoState.sessionsCompleted;

        showToast('🍅 بطل! أنهيت جلسة تركيز كاملة (+5 نقاط مكافأة)', 'reward');
        showCelebration('🍅', 'عمل رائع!', 'لقد أكملت جلسة التركيز بنجاح! خذ استراحة الآن.');

        const selectedDate = state.selectedDate || getToday();
        if (!state.dailyHistory[selectedDate]) {
            state.dailyHistory[selectedDate] = { points: 0, tasksCompleted: 0, totalTasks: 0 };
        }
        state.dailyHistory[selectedDate].points += 5;
        persistAll();
        renderAll();

        setPomodoroMode('shortBreak', 5);
    } else {
        showToast('🧠 انتهت الاستراحة، فلنعد بكامل تركيزنا للمهام!', 'success');
        setPomodoroMode('work', 25);
    }
}

// ==========================================
// WEEKLY REVIEW SYSTEM
// ==========================================

function openWeeklyReview() {
    const modal = document.getElementById('weeklyReviewModal');
    if (!modal) return;
    modal.classList.add('show');

    const selectedDate = state.selectedDate || getToday();
    const weekKey = getWeekKey(new Date(selectedDate));
    const weekStart = new Date(weekKey);
    
    let totalPoints = getWeeklyTotalPoints();
    let totalTasksCompleted = 0;
    let totalTasks = 0;

    for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        const key = d.toISOString().split('T')[0];
        if (state.dailyHistory[key]) {
            totalTasksCompleted += state.dailyHistory[key].tasksCompleted || 0;
            totalTasks += state.dailyHistory[key].totalTasks || 0;
        }
    }

    const totalGoalsCompleted = state.weeklyGoals.filter(g => g.completed).length;
    const totalGoals = state.weeklyGoals.length;

    const statsContainer = document.getElementById('reviewStats');
    if (statsContainer) {
        statsContainer.innerHTML = `
            <div class="review-stat">
                <span class="review-stat-value">${totalPoints}</span>
                <span class="review-stat-label">نقاط الأسبوع ⭐</span>
            </div>
            <div class="review-stat">
                <span class="review-stat-value">${totalTasksCompleted}/${totalTasks}</span>
                <span class="review-stat-label">المهام اليومية 📋</span>
            </div>
            <div class="review-stat">
                <span class="review-stat-value">${totalGoalsCompleted}/${totalGoals}</span>
                <span class="review-stat-label">الأهداف الأسبوعية 🎯</span>
            </div>
        `;
    }

    renderPastReviews();
}

function closeWeeklyReview() {
    const modal = document.getElementById('weeklyReviewModal');
    if (modal) {
        modal.classList.remove('show');
    }
}

function saveWeeklyReview() {
    const good = document.getElementById('reviewGood').value.trim();
    const improve = document.getElementById('reviewImprove').value.trim();
    const nextWeek = document.getElementById('reviewNextWeek').value.trim();

    if (!good && !improve && !nextWeek) {
        showToast('⚠️ يرجى تعبئة خانة واحدة على الأقل قبل الحفظ', '');
        return;
    }

    const selectedDate = state.selectedDate || getToday();
    const weekKey = getWeekKey(new Date(selectedDate));
    const reviews = loadData(STORAGE_KEYS.WEEKLY_REVIEWS, []);

    const filteredReviews = reviews.filter(r => r.weekKey !== weekKey);

    const newReview = {
        id: generateId(),
        weekKey: weekKey,
        dateStr: selectedDate,
        timestamp: Date.now(),
        good,
        improve,
        nextWeek
    };

    filteredReviews.push(newReview);
    saveData(STORAGE_KEYS.WEEKLY_REVIEWS, filteredReviews);

    showToast('💾 تم حفظ مراجعتك الأسبوعية بنجاح!', 'success');

    document.getElementById('reviewGood').value = '';
    document.getElementById('reviewImprove').value = '';
    document.getElementById('reviewNextWeek').value = '';

    renderPastReviews();
}

function renderPastReviews() {
    const reviews = loadData(STORAGE_KEYS.WEEKLY_REVIEWS, []);
    const container = document.getElementById('pastReviews');
    if (!container) return;

    if (reviews.length === 0) {
        container.innerHTML = `
            <div class="empty-state-sub" style="text-align:center; padding:15px; opacity:0.5;">لا توجد مراجعات سابقة محفوظة بعد.</div>
        `;
        return;
    }

    reviews.sort((a, b) => b.timestamp - a.timestamp);

    container.innerHTML = `
        <h3 style="margin-top: 25px; margin-bottom: 12px; font-size:1.1rem; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:8px;">📝 سجل المراجعات الأسبوعية السابقة:</h3>
        <div style="display:flex; flex-direction:column; gap: 15px;">
            ${reviews.map(r => `
                <div class="past-review-item glass-card" style="position:relative;">
                    <div class="past-review-date" style="font-size: var(--font-size-xs); color: var(--accent-amber); font-weight:700; margin-bottom: 8px;">أسبوع: ${r.weekKey}</div>
                    ${r.good ? `
                        <div class="past-review-section" style="margin-bottom: 8px;">
                            <strong style="font-size: var(--font-size-xs); color: var(--text-muted); display:block;">✅ ما سار بشكل جيد:</strong>
                            <p style="font-size: var(--font-size-sm); color: var(--text-secondary); margin-top:2px;">${escapeHtml(r.good)}</p>
                        </div>
                    ` : ''}
                    ${r.improve ? `
                        <div class="past-review-section" style="margin-bottom: 8px;">
                            <strong style="font-size: var(--font-size-xs); color: var(--text-muted); display:block;">📈 ما يمكن تحسينه:</strong>
                            <p style="font-size: var(--font-size-sm); color: var(--text-secondary); margin-top:2px;">${escapeHtml(r.improve)}</p>
                        </div>
                    ` : ''}
                    ${r.nextWeek ? `
                        <div class="past-review-section">
                            <strong style="font-size: var(--font-size-xs); color: var(--text-muted); display:block;">🎯 الأهداف القادمة:</strong>
                            <p style="font-size: var(--font-size-sm); color: var(--text-secondary); margin-top:2px;">${escapeHtml(r.nextWeek)}</p>
                        </div>
                    ` : ''}
                    <button class="task-action-btn delete-btn" onclick="deleteWeeklyReview('${r.id}')" style="position:absolute; top:12px; left:12px; opacity:1;">🗑️</button>
                </div>
            `).join('')}
        </div>
    `;
}

function deleteWeeklyReview(reviewId) {
    const reviews = loadData(STORAGE_KEYS.WEEKLY_REVIEWS, []);
    const updated = reviews.filter(r => r.id !== reviewId);
    saveData(STORAGE_KEYS.WEEKLY_REVIEWS, updated);
    showToast('🗑️ تم حذف تقرير المراجعة', '');
    renderPastReviews();
}

// ==========================================
// THEME, SEARCH, FILTERS & UNDO
// ==========================================

function initTheme() {
    const savedTheme = localStorage.getItem('jadwali_theme') || 'dark';
    document.body.classList.toggle('light-theme', savedTheme === 'light');
    const btn = document.getElementById('btnTheme');
    if (btn) {
        btn.textContent = savedTheme === 'light' ? '☀️' : '🌙';
    }
}

function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('jadwali_theme', isLight ? 'light' : 'dark');
    const btn = document.getElementById('btnTheme');
    if (btn) {
        btn.textContent = isLight ? '☀️' : '🌙';
    }
}

function handleSearch(value) {
    state.searchQuery = (value || '').trim().toLowerCase();
    renderDailyView();
    renderEisenhowerMatrix();
}

function setFilter(filter, btn) {
    state.currentFilter = filter || 'all';
    document.querySelectorAll('.filter-chip').forEach(chip => chip.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderDailyView();
    renderEisenhowerMatrix();
}

function setCategoryFilter(value) {
    state.categoryFilter = value || 'all';
    renderDailyView();
    renderEisenhowerMatrix();
}

function getVisibleDailyTasks() {
    const query = state.searchQuery;
    return state.dailyTasks.filter(task => {
        const matchesQuery = !query
            || (task.name || '').toLowerCase().includes(query)
            || (task.notes || '').toLowerCase().includes(query);
        const matchesStatus =
            state.currentFilter === 'all'
            || (state.currentFilter === 'pending' && !task.completed)
            || (state.currentFilter === 'completed' && task.completed)
            || (state.currentFilter === 'urgent' && task.urgent);
        const matchesCategory = state.categoryFilter === 'all' || task.category === state.categoryFilter;
        return matchesQuery && matchesStatus && matchesCategory;
    });
}

function showUndoToast(message) {
    const toast = document.getElementById('undoToast');
    const messageEl = document.getElementById('undoMessage');
    const progress = document.getElementById('undoProgress');
    if (!toast) return;

    if (messageEl) messageEl.textContent = message;
    toast.style.display = 'flex';
    if (progress) {
        progress.style.animation = 'none';
        progress.offsetHeight;
        progress.style.animation = 'undoCountdown 5s linear forwards';
    }

    clearTimeout(state.pendingDeleteTimer);
    state.pendingDeleteTimer = setTimeout(() => {
        state.pendingDelete = null;
        toast.style.display = 'none';
    }, 5000);
}

function undoDelete() {
    const pending = state.pendingDelete;
    if (!pending) return;

    clearTimeout(state.pendingDeleteTimer);
    if (pending.type === 'daily') {
        restoreDailyTask(pending.item);
    } else if (pending.type === 'weekly') {
        state.weeklyGoals.push(pending.item);
        state.weeklyGoals.sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            return b.priority - a.priority;
        });
        persistAll();
    }

    state.pendingDelete = null;
    const toast = document.getElementById('undoToast');
    if (toast) toast.style.display = 'none';
    renderAll();
    showToast('↩ تم التراجع عن الحذف', 'success');
}

function initKeyboardShortcuts() {
    document.addEventListener('keydown', (event) => {
        if (!event.ctrlKey || event.altKey || event.metaKey) return;

        const key = event.key.toLowerCase();
        if (key === 'f') {
            const searchInput = document.getElementById('searchInput');
            if (searchInput) {
                event.preventDefault();
                searchInput.focus();
                searchInput.select();
            }
        } else if (key === 'n') {
            const taskInput = document.getElementById('dailyTaskName');
            const dailyTab = document.getElementById('tab-daily');
            if (taskInput) {
                event.preventDefault();
                if (dailyTab && state.currentView !== 'daily') dailyTab.click();
                taskInput.focus();
            }
        }
    });
}

// ==========================================
// BACKUP: IMPORT & EXPORT SYSTEM
// ==========================================

function exportData() {
    const exportObj = {};
    Object.values(STORAGE_KEYS).forEach(key => {
        exportObj[key] = loadData(key, null);
    });

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportObj, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `jadwali_backup_${getToday()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    showToast('📤 تم تصدير بياناتك بنجاح كملف JSON!', 'success');
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (typeof imported !== 'object') throw new Error('الملف غير صالح');

            Object.entries(imported).forEach(([key, val]) => {
                if (val !== null) {
                    localStorage.setItem(key, JSON.stringify(val));
                }
            });

            showToast('📥 تم استيراد بياناتك بنجاح! جاري تنشيط الواجهة...', 'success');
            setTimeout(() => window.location.reload(), 1200);
        } catch (err) {
            showToast('❌ فشل الاستيراد. تأكد من صحة الملف وسلامته.', 'danger');
        }
    };
    reader.readAsText(file);
}

// ==========================================
// PRINT REPORT & NOTIFICATIONS
// ==========================================

function printReport() {
    window.print();
}

function requestNotificationPermission() {
    if (!('Notification' in window)) {
        showToast('⚠️ المتصفح الحالي لا يدعم إشعارات النظام الحقيقية.', '');
        return;
    }

    Notification.requestPermission().then(permission => {
        const btn = document.getElementById('btnNotification');
        if (permission === 'granted') {
            showToast('🔔 تم تفعيل إشعارات نظام التشغيل بنجاح!', 'success');
            if (btn) {
                btn.textContent = '🔕';
                btn.title = 'إلغاء تفعيل الإشعارات (يرجى إدارتها من إعدادات المتصفح)';
            }
            scheduleTaskReminders();
        } else {
            showToast('❌ تم حظر إذن الإشعارات من المتصفح.', '');
        }
    });
}

function getTaskReminderDate(task) {
    if (!task || task.completed || !task.date || !task.time) return null;
    const [hours, minutes] = task.time.split(':').map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
    const reminderDate = parseDateKey(task.date);
    reminderDate.setHours(hours, minutes, 0, 0);
    return reminderDate;
}

function clearTaskReminder(taskId) {
    const timerId = state.taskReminderTimers[taskId];
    if (timerId) {
        clearTimeout(timerId);
        delete state.taskReminderTimers[taskId];
    }
}

function scheduleTaskReminder(task) {
    clearTaskReminder(task?.id);

    if (!task || !('Notification' in window) || Notification.permission !== 'granted') return;

    const reminderDate = getTaskReminderDate(task);
    if (!reminderDate) return;

    const delay = reminderDate.getTime() - Date.now();
    if (delay <= 0 || delay > 2147483647) return;

    state.taskReminderTimers[task.id] = setTimeout(() => {
        delete state.taskReminderTimers[task.id];
        new Notification('تذكير مهمة', {
            body: `${task.time} - ${task.name}`,
            tag: `jadwali-task-${task.id}`,
            renotify: true,
        });
    }, delay);
}

function scheduleTaskReminders() {
    Object.keys(state.taskReminderTimers).forEach(clearTaskReminder);
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    loadData(STORAGE_KEYS.DAILY_TASKS, [])
        .filter(task => task && !task.completed)
        .forEach(scheduleTaskReminder);
}

// ==========================================
// MOTIVATIONAL QUOTES BANNER
// ==========================================

function initQuote() {
    const today = getToday();
    const dismissedDate = localStorage.getItem('jadwali_quote_dismissed_date');
    const banner = document.getElementById('quoteBanner');

    if (dismissedDate === today) {
        if (banner) banner.classList.add('hidden');
        return;
    }

    if (banner) {
        banner.classList.remove('hidden');
    }

    const dayOfMonth = new Date().getDate();
    const index = dayOfMonth % MOTIVATIONAL_QUOTES.length;
    const txt = document.getElementById('quoteText');
    if (txt) txt.textContent = MOTIVATIONAL_QUOTES[index];
}

function dismissQuote() {
    const banner = document.getElementById('quoteBanner');
    if (banner) banner.classList.add('hidden');
    localStorage.setItem('jadwali_quote_dismissed_date', getToday());
    showToast('💡 تم إخفاء الاقتباس التحفيزي لليوم.', '');
}

// ==========================================
// ADVANCED STATS VIEW
// ==========================================

function getMonthPointsByDate(date) {
    const year = date.getFullYear();
    const month = date.getMonth();
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    let points = 0;
    let tasks = 0;

    Object.entries(state.dailyHistory).forEach(([key, data]) => {
        if (key.startsWith(monthKey)) {
            points += data.points || 0;
            tasks += data.tasksCompleted || 0;
        }
    });

    return { points, tasks };
}

function renderStatsView() {
    if (!document.getElementById('view-stats')) return;
    renderYearHeatmap();
    renderMonthlyTrendChart();
    renderStatsSummary();
    renderCategoryDonut();
}

function renderYearHeatmap() {
    const heatmap = document.getElementById('yearHeatmap');
    const select = document.getElementById('heatmapYearSelect');
    const labels = document.getElementById('heatmapMonthsLabels');
    if (!heatmap || !select) return;

    const currentYear = new Date(state.selectedDate || getToday()).getFullYear();
    const years = new Set([currentYear]);
    Object.keys(state.dailyHistory).forEach(key => years.add(parseInt(key.slice(0, 4), 10)));

    if (select.options.length === 0) {
        Array.from(years).sort((a, b) => b - a).forEach(year => {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            select.appendChild(option);
        });
        select.value = currentYear;
    }

    const year = parseInt(select.value, 10) || currentYear;
    const start = new Date(year, 0, 1);
    const end = new Date(year, 11, 31);
    let html = '';

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const points = state.dailyHistory[key]?.points || 0;
        let intensity = 0;
        if (points >= 46) intensity = 4;
        else if (points >= 26) intensity = 3;
        else if (points >= 11) intensity = 2;
        else if (points >= 1) intensity = 1;

        html += `<div class="heatmap-cell" data-intensity="${intensity}" title="${key}: ${points} نقطة" onclick="handleGridCellClick('${key}')"></div>`;
    }

    heatmap.innerHTML = html;
    if (labels) {
        labels.innerHTML = MONTH_NAMES.map(name => `<span class="heatmap-month-label" style="width: calc(100% / 12);">${name}</span>`).join('');
    }
}

function renderMonthlyTrendChart() {
    const chart = document.getElementById('monthlyTrendChart');
    if (!chart) return;

    const selected = new Date(state.selectedDate || getToday());
    const months = [];
    for (let i = 11; i >= 0; i--) {
        const d = new Date(selected.getFullYear(), selected.getMonth() - i, 1);
        const data = getMonthPointsByDate(d);
        months.push({ date: d, ...data });
    }

    const maxPoints = Math.max(1, ...months.map(m => m.points));
    chart.innerHTML = months.map(month => {
        const height = Math.max(4, (month.points / maxPoints) * 150);
        const isCurrent = month.date.getMonth() === selected.getMonth() && month.date.getFullYear() === selected.getFullYear();
        return `
            <div class="trend-bar-wrap" title="${MONTH_NAMES[month.date.getMonth()]} ${month.date.getFullYear()}: ${month.points} نقطة">
                <span class="trend-bar-val">${month.points}</span>
                <div class="trend-bar ${isCurrent ? 'current-month' : ''}" style="height:${height}px"></div>
                <span class="trend-bar-label">${MONTH_NAMES[month.date.getMonth()].slice(0, 3)}</span>
            </div>
        `;
    }).join('');
}

function renderStatsSummary() {
    const container = document.getElementById('statsSummaryGrid');
    if (!container) return;

    const allTasks = loadData(STORAGE_KEYS.DAILY_TASKS, []);
    const completed = allTasks.filter(t => t.completed);
    const totalPoints = Object.values(state.dailyHistory).reduce((sum, day) => sum + (day.points || 0), 0);
    const bestDay = Object.entries(state.dailyHistory).reduce((best, [date, day]) => {
        return (day.points || 0) > best.points ? { date, points: day.points || 0 } : best;
    }, { date: '--', points: 0 });

    container.innerHTML = [
        { icon: '⭐', value: totalPoints, label: 'إجمالي النقاط' },
        { icon: '✅', value: completed.length, label: 'مهام مكتملة' },
        { icon: '🔥', value: state.streak.count, label: 'سلسلة الإنجاز' },
        { icon: '🏆', value: bestDay.points, label: `أفضل يوم ${bestDay.date}` },
    ].map(card => `
        <div class="stats-card">
            <div class="stats-card-icon">${card.icon}</div>
            <div class="stats-card-value">${card.value}</div>
            <div class="stats-card-label">${card.label}</div>
        </div>
    `).join('');
}

function renderCategoryDonut() {
    const canvas = document.getElementById('donutCanvas');
    const legend = document.getElementById('donutLegend');
    if (!canvas || !legend) return;

    const ctx = canvas.getContext('2d');
    const allTasks = loadData(STORAGE_KEYS.DAILY_TASKS, []).filter(t => t.completed);
    const breakdown = {};
    allTasks.forEach(task => {
        const cat = task.category || 'شخصي';
        breakdown[cat] = (breakdown[cat] || 0) + (task.priority || 0);
    });

    const entries = Object.entries(breakdown);
    const total = entries.reduce((sum, [, points]) => sum + points, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (total === 0) {
        legend.innerHTML = '<span class="empty-state-sub">لا توجد بيانات كافية بعد</span>';
        return;
    }

    const colors = ['#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#8b5cf6', '#06b6d4'];
    let start = -Math.PI / 2;
    entries.forEach(([cat, points], index) => {
        const slice = (points / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(110, 110);
        ctx.arc(110, 110, 90, start, start + slice);
        ctx.closePath();
        ctx.fillStyle = colors[index % colors.length];
        ctx.fill();
        start += slice;
    });

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(110, 110, 55, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    legend.innerHTML = entries.map(([cat, points], index) => `
        <div class="donut-legend-item">
            <span class="donut-legend-color" style="background:${colors[index % colors.length]}"></span>
            <span>${CATEGORY_MAP[cat] || '📋'} ${cat}: ${points}</span>
        </div>
    `).join('');
}

// ==========================================
// RENDERING ENGINES
// ==========================================

function renderDailyView() {
    const stats = getDailyStats();

    document.getElementById('dailyCompleted').textContent = stats.completed;
    document.getElementById('dailyPending').textContent = stats.pending;
    document.getElementById('dailyPoints').textContent = stats.points;
    document.getElementById('dailyProgressText').textContent = stats.progress + '%';

    const ring = document.getElementById('dailyProgressRing');
    if (ring) {
        const circumference = 113.1;
        const offset = circumference - (stats.progress / 100) * circumference;
        ring.style.strokeDashoffset = offset;
    }

    const target = state.targets.daily;
    const targetPercent = Math.min(100, Math.round((stats.points / target) * 100));
    document.getElementById('dailyTargetFill').style.width = targetPercent + '%';
    document.getElementById('dailyTargetPercent').textContent = targetPercent + '%';
    document.getElementById('dailyTarget').value = target;

    document.getElementById('dailyTabPoints').textContent = stats.points + ' نقطة';

    const selectedDate = state.selectedDate || getToday();
    const today = getToday();
    const datePicker = document.getElementById('datePicker');
    if (datePicker) datePicker.value = selectedDate;

    const dateLabel = document.getElementById('dateLabel');
    if (dateLabel) {
        const selDate = parseDateKey(selectedDate);
        const dayName = DAY_NAMES[selDate.getDay()];
        const dayNum = selDate.getDate();
        const monthNum = selDate.getMonth() + 1;
        const fullDateStr = `${dayName} المصادف ${dayNum}/${monthNum}`;

        if (selectedDate === today) {
            dateLabel.textContent = `اليوم — ${fullDateStr}`;
        } else {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayKey = yesterday.toISOString().split('T')[0];

            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const tomorrowKey = tomorrow.toISOString().split('T')[0];

            if (selectedDate === yesterdayKey) {
                dateLabel.textContent = `أمس — ${fullDateStr}`;
            } else if (selectedDate === tomorrowKey) {
                dateLabel.textContent = `غداً — ${fullDateStr}`;
            } else {
                const monthName = MONTH_NAMES[selDate.getMonth()];
                const year = selDate.getFullYear();
                dateLabel.textContent = `${dayName}، ${dayNum} ${monthName} ${year}`;
            }
        }
    }

    const todayBtn = document.getElementById('todayBtn');
    if (todayBtn) {
        todayBtn.style.display = selectedDate === today ? 'none' : 'block';
    }

    const container = document.getElementById('dailyTasksList');
    const visibleTasks = getVisibleDailyTasks();
    if (state.dailyTasks.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📝</div>
                <div class="empty-state-text">لا توجد مهام مضافة لهذا اليوم</div>
                <div class="empty-state-sub">اكتب مهمتك الأولى بالاستمارة أعلاه وابدأ بجمع النقاط!</div>
            </div>
        `;
        return;
    }
    if (visibleTasks.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">🔎</div>
                <div class="empty-state-text">لا توجد مهام مطابقة للبحث أو الفلاتر</div>
                <div class="empty-state-sub">جرّب تغيير كلمات البحث أو عرض كل المهام.</div>
            </div>
        `;
        return;
    }

    container.innerHTML = visibleTasks.map(task => {
        // IN-PLACE EDIT MODE CHECK
        if (task.id === state.editingTaskId) {
            return `
                <div class="task-item" style="border-right: 4px solid var(--accent-amber); padding: var(--space-lg);">
                    <form class="edit-form-inline" onsubmit="handleSaveTaskEdit(event, '${task.id}')">
                        <div class="edit-form-row">
                            <input type="text" id="editTaskName-${task.id}" class="edit-task-input" value="${escapeHtml(task.name)}" required>
                            <select id="editTaskPriority-${task.id}" class="priority-select" style="padding: 6px 12px; font-size:12px; height:auto;">
                                <option value="5" ${task.priority === 5 ? 'selected' : ''}>🔴 حرج</option>
                                <option value="3" ${task.priority === 3 ? 'selected' : ''}>🟠 مهم</option>
                                <option value="2" ${task.priority === 2 ? 'selected' : ''}>🟡 متوسط</option>
                                <option value="1" ${task.priority === 1 ? 'selected' : ''}>🟢 منخفض</option>
                            </select>
                        </div>
                        <div class="edit-form-row" style="margin-top:8px;">
                            <select id="editTaskCategory-${task.id}" class="category-select" style="padding: 6px 12px; font-size:12px; height:auto;">
                                <option value="عمل" ${task.category === 'عمل' ? 'selected' : ''}>💼 عمل</option>
                                <option value="دراسة" ${task.category === 'دراسة' ? 'selected' : ''}>📚 دراسة</option>
                                <option value="صحة" ${task.category === 'صحة' ? 'selected' : ''}>🏃 صحة</option>
                                <option value="شخصي" ${task.category === 'شخصي' ? 'selected' : ''}>🧘 شخصي</option>
                                <option value="مالي" ${task.category === 'مالي' ? 'selected' : ''}>💰 مالي</option>
                                <option value="اجتماعي" ${task.category === 'اجتماعي' ? 'selected' : ''}>👥 اجتماعي</option>
                            </select>
                            <input type="time" id="editTaskTime-${task.id}" class="time-input" style="padding: 6px 12px; font-size:12px;" value="${task.time || ''}">
                            <button type="submit" class="edit-form-btn edit-btn-save">✔️ حفظ</button>
                            <button type="button" class="edit-form-btn edit-btn-cancel" onclick="handleCancelTaskEdit()">❌ إلغاء</button>
                        </div>
                        <div class="edit-form-row" style="margin-top:8px;">
                            <textarea id="editTaskNotes-${task.id}" class="task-notes-input" rows="2" placeholder="ملاحظات إضافية...">${escapeHtml(task.notes || '')}</textarea>
                        </div>
                    </form>
                </div>
            `;
        }

        let metaHtml = `<span class="task-category-badge">${CATEGORY_MAP[task.category] || '📋'} ${task.category}</span>`;
        if (task.time) {
            metaHtml += `<span>🕐 ${task.time}</span>`;
        }
        if (task.urgent) {
            metaHtml += `<span class="badge-urgent">⚡ عاجل</span>`;
        }
        if (task.recurring) {
            metaHtml += `<span class="badge-recurring">🔄 متكرر</span>`;
        }
        if (task.notes) {
            metaHtml += `<span class="task-note-display">${escapeHtml(task.notes)}</span>`;
        }

        // Subtasks calculations
        const subtasks = task.subtasks || [];
        const totalSubs = subtasks.length;
        const doneSubs = subtasks.filter(s => s.completed).length;
        
        let subtasksProgressHtml = '';
        if (totalSubs > 0) {
            const subPercent = Math.round((doneSubs / totalSubs) * 100);
            subtasksProgressHtml = `
                <div class="subtask-fraction" style="font-size: var(--font-size-xs); color: var(--accent-emerald); font-weight:700; margin-top:2px;">
                    🧩 خطوات العمل: ${doneSubs}/${totalSubs} (${subPercent}%)
                </div>
            `;
        }

        // Subtasks checklist HTML
        let subtasksListHtml = '';
        if (totalSubs > 0 || state.editingTaskId === null) {
            subtasksListHtml = `
                <div class="subtasks-container">
                    ${subtasks.map(sub => `
                        <div class="subtask-item ${sub.completed ? 'completed' : ''}">
                            <div class="subtask-checkbox ${sub.completed ? 'checked' : ''}" onclick="handleToggleSubtask('${task.id}', '${sub.id}')"></div>
                            <span class="subtask-name">${escapeHtml(sub.name)}</span>
                            <button class="subtask-delete" onclick="handleDeleteSubtask('${task.id}', '${sub.id}')" title="حذف الخطوة">✕</button>
                        </div>
                    `).join('')}
                    <form class="subtask-add-form" onsubmit="handleAddSubtask(event, '${task.id}')" style="display:flex; gap: 8px; margin-top:5px;">
                        <input type="text" class="subtask-input" placeholder="أضف خطوة فرعية لتفكيك المهمة..." required style="flex:1; padding: 4px 8px; font-size:12px;">
                        <button type="submit" class="subtask-add-btn" style="padding: 4px 10px; font-size:12px;">أضف</button>
                    </form>
                </div>
            `;
        }

        return `
            <div class="task-item ${task.completed ? 'completed' : ''}" data-priority="${task.priority}" data-id="${task.id}" style="flex-direction: column; align-items: stretch; gap: 10px;">
                <div style="display:flex; align-items:center; gap: var(--space-md); width:100%;">
                    <div class="task-checkbox ${task.completed ? 'checked' : ''}" onclick="handleToggleDailyTask('${task.id}')"></div>
                    <div class="task-info">
                        <span class="task-name">${escapeHtml(task.name)}</span>
                        <div class="task-meta">
                            ${metaHtml}
                        </div>
                        ${subtasksProgressHtml}
                    </div>
                    <div class="task-points-badge" data-priority="${task.priority}">
                        ⭐ ${task.priority}
                    </div>
                    <div class="task-actions">
                        <button class="task-action-btn" onclick="handleEnableTaskEdit('${task.id}')" title="تعديل المهمة">✏️</button>
                        <button class="task-action-btn delete-btn" onclick="handleDeleteDailyTask('${task.id}')" title="حذف المهمة">🗑️</button>
                    </div>
                </div>
                ${subtasksListHtml}
            </div>
        `;
    }).join('');
}

function renderWeeklyView() {
    const stats = getWeeklyStats();
    const selectedDate = state.selectedDate || getToday();
    const weekNum = getWeekNumber(new Date(selectedDate));

    document.getElementById('weekLabel').textContent = `الأسبوع ${weekNum}`;
    document.getElementById('weeklyTotalPoints').textContent = stats.totalPoints;
    document.getElementById('weeklyAvgPoints').textContent = stats.avgPoints;
    document.getElementById('weeklyBestDay').textContent = stats.bestDay;

    document.getElementById('weeklyTabPoints').textContent = stats.totalPoints + ' نقطة';

    const target = state.targets.weekly;
    const targetPercent = Math.min(100, Math.round((stats.totalPoints / target) * 100));
    document.getElementById('weeklyTargetFill').style.width = targetPercent + '%';
    document.getElementById('weeklyTargetPercent').textContent = targetPercent + '%';
    document.getElementById('weeklyTarget').value = target;

    const goalsContainer = document.getElementById('weeklyGoalsList');
    if (state.weeklyGoals.length === 0) {
        goalsContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">🎯</div>
                <div class="empty-state-text">لا توجد أهداف أسبوعية مضافة</div>
                <div class="empty-state-sub">حدد أهداف الأسبوع لتتبع تقدمك المرتكز!</div>
            </div>
        `;
    } else {
        goalsContainer.innerHTML = state.weeklyGoals.map(goal => {
            // IN-PLACE GOAL EDITING
            if (goal.id === state.editingTaskId) {
                return `
                    <div class="task-item" style="border-right: 4px solid var(--accent-amber); padding: var(--space-md);">
                        <form class="edit-form-inline" onsubmit="handleSaveGoalEdit(event, '${goal.id}')">
                            <div class="edit-form-row">
                                <input type="text" id="editGoalName-${goal.id}" class="edit-task-input" value="${escapeHtml(goal.name)}" required>
                                <select id="editGoalPriority-${goal.id}" class="priority-select" style="padding: 6px 12px; font-size:12px; height:auto; width:auto;">
                                    <option value="10" ${goal.priority === 10 ? 'selected' : ''}>🔴 جوهري (10ن)</option>
                                    <option value="7" ${goal.priority === 7 ? 'selected' : ''}>🟠 مهم (7ن)</option>
                                    <option value="4" ${goal.priority === 4 ? 'selected' : ''}>🟡 ثانوي (4ن)</option>
                                </select>
                                <button type="submit" class="edit-form-btn edit-btn-save">✔️ حفظ</button>
                                <button type="button" class="edit-form-btn edit-btn-cancel" onclick="handleCancelTaskEdit()">❌ إلغاء</button>
                            </div>
                        </form>
                    </div>
                `;
            }

            return `
                <div class="task-item ${goal.completed ? 'completed' : ''}" data-priority="${goal.priority}" data-id="${goal.id}">
                    <div class="task-checkbox ${goal.completed ? 'checked' : ''}" onclick="handleToggleWeeklyGoal('${goal.id}')"></div>
                    <div class="task-info">
                        <span class="task-name">${escapeHtml(goal.name)}</span>
                    </div>
                    <div class="task-points-badge" data-priority="${goal.priority}">
                        ⭐ ${goal.priority}
                    </div>
                    <div class="task-actions">
                        <button class="task-action-btn" onclick="handleEnableTaskEdit('${goal.id}')" title="تعديل الهدف">✏️</button>
                        <button class="task-action-btn delete-btn" onclick="handleDeleteWeeklyGoal('${goal.id}')" title="حذف الهدف">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderDaysChart();
}

function renderDaysChart() {
    const selectedDate = state.selectedDate || getToday();
    const weekStart = new Date(getWeekKey(new Date(selectedDate)));
    const today = getToday();
    const chart = document.getElementById('daysChart');
    const dayData = [];

    let maxPoints = 1;
    for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        const key = d.toISOString().split('T')[0];
        const points = state.dailyHistory[key]?.points || 0;
        if (points > maxPoints) maxPoints = points;
        dayData.push({
            label: DAY_NAMES[d.getDay()],
            points,
            isToday: key === today,
        });
    }

    chart.innerHTML = dayData.map(day => {
        const height = Math.max(4, (day.points / maxPoints) * 160);
        return `
            <div class="day-bar-wrapper">
                <span class="day-bar-value">${day.points}</span>
                <div class="day-bar ${day.isToday ? 'today' : ''}" style="height: ${height}px"></div>
                <span class="day-bar-label">${day.label}</span>
            </div>
        `;
    }).join('');
}

function renderMonthlyView() {
    const stats = getMonthlyStats();

    document.getElementById('monthLabel').textContent = stats.monthLabel;
    document.getElementById('monthlyTotalPoints').textContent = stats.totalPoints;
    document.getElementById('monthlyTasksDone').textContent = stats.tasksDone;
    document.getElementById('monthlyRank').textContent = stats.rank.name;
    document.getElementById('rankIcon').textContent = stats.rank.icon;

    document.getElementById('monthlyTabPoints').textContent = stats.totalPoints + ' نقطة';

    const target = state.targets.monthly;
    const targetPercent = Math.min(100, Math.round((stats.totalPoints / target) * 100));
    document.getElementById('monthlyTargetFill').style.width = targetPercent + '%';
    document.getElementById('monthlyTargetPercent').textContent = targetPercent + '%';
    document.getElementById('monthlyTarget').value = target;

    document.querySelectorAll('.rank-tier').forEach(el => {
        el.classList.remove('active');
        if (el.dataset.tier === stats.rank.tier) {
            el.classList.add('active');
        }
    });

    renderWeeksChart();
    renderCategoryChart(stats.categoryBreakdown);
    renderMonthlyGoals();
    
    // RENDER INTERACTIVE GITHUB MONTH GRID
    renderMonthlyGrid();
}

function renderMonthlyGoals() {
    const container = document.getElementById('monthlyGoalsList');
    const summary = document.getElementById('monthlyGoalsSummary');
    if (!container) return;

    const { goals } = getCurrentMonthGoals();
    const completed = goals.filter(goal => goal.completed).length;
    const progress = goals.length > 0 ? Math.round((completed / goals.length) * 100) : 0;

    if (summary) {
        summary.textContent = goals.length > 0
            ? `${completed}/${goals.length} مكتملة - ${progress}%`
            : 'لا توجد أهداف محددة لهذا الشهر';
    }

    if (goals.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📅</div>
                <div class="empty-state-text">لا توجد أهداف شهرية لهذا الشهر</div>
                <div class="empty-state-sub">الخطة الشهرية مضافة من يوليو إلى ديسمبر 2026.</div>
            </div>
        `;
        return;
    }

    container.innerHTML = goals.map(goal => `
        <div class="monthly-goal-item ${goal.completed ? 'completed' : ''}" data-id="${goal.id}">
            <div class="task-checkbox ${goal.completed ? 'checked' : ''}" onclick="handleToggleMonthlyGoal('${goal.id}')"></div>
            <span class="monthly-goal-name">${escapeHtml(goal.name)}</span>
        </div>
    `).join('');
}

function renderWeeksChart() {
    const weeks = getWeeksInMonth();
    const chart = document.getElementById('weeksChart');
    if (!chart) return;
    const maxPoints = Math.max(1, ...weeks.map(w => w.points));

    chart.innerHTML = weeks.map(week => {
        const width = Math.max(2, (week.points / maxPoints) * 100);
        return `
            <div class="week-bar-row">
                <span class="week-bar-label">${week.label}</span>
                <div class="week-bar-track">
                    <div class="week-bar-fill ${week.isCurrent ? 'current' : ''}" style="width: ${width}%">
                        <span class="week-bar-value">${week.points} نقطة</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function renderCategoryChart(breakdown) {
    const chart = document.getElementById('categoryChart');
    if (!chart) return;
    const categories = Object.entries(breakdown);

    if (categories.length === 0) {
        chart.innerHTML = `
            <div class="empty-state" style="grid-column: 1/-1;">
                <div class="empty-state-icon">📂</div>
                <div class="empty-state-text">لا توجد بيانات مهام مكتملة بعد</div>
                <div class="empty-state-sub">أكمل بعض المهام في مختلف الفئات لرؤية التحليل المتكامل!</div>
            </div>
        `;
        return;
    }

    chart.innerHTML = categories.map(([cat, data]) => `
        <div class="category-item">
            <span class="category-emoji">${CATEGORY_MAP[cat] || '📋'}</span>
            <span class="category-name">${cat}</span>
            <span class="category-points">${data.points}</span>
            <span class="category-count">${data.count} مهمة</span>
        </div>
    `).join('');
}

function renderAll() {
    renderDailyView();
    renderWeeklyView();
    renderMonthlyView();
    renderEisenhowerMatrix();
    renderStatsView();
    updateHeaderStats();
}

function updateHeaderStats() {
    const monthlyStats = getMonthlyStats();
    animateNumber('totalPointsDisplay', monthlyStats.totalPoints);
    document.getElementById('streakDisplay').textContent = state.streak.count;
}

// ==========================================
// FEEDBACK & ANIMATIONS
// ==========================================

function handleToggleDailyTask(taskId) {
    const task = toggleDailyTask(taskId);
    if (task && task.completed) {
        showToast(`✅ أحسنت! مجهود عظيم: +${task.priority} نقطة`, 'success');

        const stats = getDailyStats();
        if (stats.pending === 0 && stats.total > 0) {
            setTimeout(() => {
                showCelebration('🏆', 'ممتاز ومذهل!', 'لقد أكملت جميع مهام هذا اليوم بنجاح كامل! 🎉');
            }, 500);
        }

        if (stats.points >= state.targets.daily) {
            setTimeout(() => {
                showToast('🎯 رائع! لقد بلغت هدفك اليومي المنشود!', 'reward');
            }, 800);
        }
    }
    renderAll();
}

function handleDeleteDailyTask(taskId) {
    const task = state.dailyTasks.find(t => t.id === taskId);
    deleteDailyTask(taskId);
    state.pendingDelete = task ? { type: 'daily', item: task } : null;
    showUndoToast('تم حذف المهمة');
    renderAll();
}

function handleToggleWeeklyGoal(goalId) {
    const goal = toggleWeeklyGoal(goalId);
    if (goal && goal.completed) {
        showToast(`🎯 هدف أسبوعي محقق! +${goal.priority} نقطة`, 'success');
    }
    renderAll();
}

function handleToggleMonthlyGoal(goalId) {
    const goal = toggleMonthlyGoal(goalId);
    if (goal && goal.completed) {
        showToast('🏆 هدف شهري محقق! خطوة قوية للأمام', 'success');
    }
    renderAll();
}

function handleDeleteWeeklyGoal(goalId) {
    const goal = state.weeklyGoals.find(g => g.id === goalId);
    deleteWeeklyGoal(goalId);
    state.pendingDelete = goal ? { type: 'weekly', item: goal } : null;
    showUndoToast('تم حذف الهدف الأسبوعي');
    renderAll();
}

function showToast(message, type = '') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'toastOut 0.3s ease-out forwards';
        setTimeout(() => toast.remove(), 300);
    }, 2800);
}

function showCelebration(emoji, title, text) {
    const overlay = document.getElementById('celebrationOverlay');
    if (!overlay) return;
    document.getElementById('celebrationEmoji').textContent = emoji;
    document.getElementById('celebrationTitle').textContent = title;
    document.getElementById('celebrationText').textContent = text;

    overlay.classList.add('show');

    const canvas = document.getElementById('confettiCanvas');
    if (canvas) {
        triggerConfetti(canvas);
    }

    setTimeout(() => {
        overlay.classList.remove('show');
    }, 3000);

    overlay.addEventListener('click', () => {
        overlay.classList.remove('show');
    }, { once: true });
}

function triggerConfetti(canvas) {
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    const particles = [];
    const colors = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#8b5cf6'];
    
    for (let i = 0; i < 100; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height - canvas.height,
            r: Math.random() * 6 + 4,
            d: Math.random() * canvas.height,
            color: colors[Math.floor(Math.random() * colors.length)],
            tilt: Math.random() * 10 - 5,
            tiltAngleIncremental: Math.random() * 0.07 + 0.02,
            tiltAngle: 0
        });
    }
    
    let animationId;
    let duration = 0;
    
    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach((p, idx) => {
            p.tiltAngle += p.tiltAngleIncremental;
            p.y += (Math.cos(p.d) + 3 + p.r / 2) / 2;
            p.x += Math.sin(p.tiltAngle);
            p.tilt = Math.sin(p.tiltAngle - idx / 3) * 15;
            
            ctx.beginPath();
            ctx.lineWidth = p.r;
            ctx.strokeStyle = p.color;
            ctx.moveTo(p.x + p.tilt + p.r / 2, p.y);
            ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 2);
            ctx.stroke();
        });
        
        duration++;
        if (duration < 120) {
            animationId = requestAnimationFrame(draw);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            cancelAnimationFrame(animationId);
        }
    }
    
    draw();
}

function animateNumber(elementId, target) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const current = parseInt(el.textContent) || 0;
    if (current === target) return;

    const duration = 600;
    const steps = 30;
    const increment = (target - current) / steps;
    let step = 0;

    const timer = setInterval(() => {
        step++;
        const value = Math.round(current + increment * step);
        el.textContent = value;
        if (step >= steps) {
            el.textContent = target;
            clearInterval(timer);
        }
    }, duration / steps);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(text));
    return div.innerHTML;
}

// ==========================================
// APP INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initKeyboardShortcuts();
    initState();

    updatePomodoroUI();

    const bellBtn = document.getElementById('btnNotification');
    if (bellBtn && 'Notification' in window && Notification.permission === 'granted') {
        bellBtn.textContent = '🔕';
        bellBtn.title = 'إلغاء تفعيل الإشعارات (يرجى إدارتها من إعدادات المتصفح)';
        scheduleTaskReminders();
    }

    // === TAB NAVIGATION ===
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const view = tab.dataset.view;
            state.currentView = view;

            document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
            const sec = document.getElementById(`view-${view}`);
            if (sec) sec.classList.add('active');

            renderAll();
        });
    });

    // === DAILY TASK FORM SUBMIT ===
    const dForm = document.getElementById('dailyTaskForm');
    if (dForm) {
        dForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('dailyTaskName').value.trim();
            const priority = document.getElementById('dailyTaskPriority').value;
            const category = document.getElementById('dailyTaskCategory').value;
            const time = document.getElementById('dailyTaskTime').value;
            const urgent = document.getElementById('dailyTaskUrgent').checked;
            const recurring = document.getElementById('dailyTaskRecurring').checked;

            let recurringDays = [];
            if (recurring) {
                const checkedBoxes = document.querySelectorAll('#recurringDaysContainer input[type="checkbox"]:checked');
                recurringDays = Array.from(checkedBoxes).map(cb => parseInt(cb.value));
            }

            if (!name) return;

            addDailyTask(name, priority, category, time, urgent, recurring, recurringDays);
            showToast('✨ تمت إضافة المهمة اليومية بنجاح!', 'success');

            document.getElementById('dailyTaskName').value = '';
            document.getElementById('dailyTaskTime').value = '';
            const notesInput = document.getElementById('dailyTaskNotes');
            if (notesInput) notesInput.value = '';
            document.getElementById('dailyTaskUrgent').checked = false;
            document.getElementById('dailyTaskRecurring').checked = false;
            document.querySelectorAll('#recurringDaysContainer input[type="checkbox"]').forEach(cb => cb.checked = false);
            toggleRecurringDays();

            renderAll();
        });
    }

    // === WEEKLY GOAL FORM SUBMIT ===
    const wForm = document.getElementById('weeklyGoalForm');
    if (wForm) {
        wForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('weeklyGoalName').value.trim();
            const priority = document.getElementById('weeklyGoalPriority').value;

            if (!name) return;

            addWeeklyGoal(name, priority);
            showToast('🎯 تمت إضافة هدفك الأسبوعي بنجاح!', 'success');
            document.getElementById('weeklyGoalName').value = '';
            renderAll();
        });
    }

    // === TARGET VALUES CHANGE ===
    const dt = document.getElementById('dailyTarget');
    if (dt) {
        dt.addEventListener('change', (e) => {
            state.targets.daily = Math.max(1, parseInt(e.target.value) || 30);
            persistAll();
            renderAll();
        });
    }

    const wt = document.getElementById('weeklyTarget');
    if (wt) {
        wt.addEventListener('change', (e) => {
            state.targets.weekly = Math.max(1, parseInt(e.target.value) || 150);
            persistAll();
            renderAll();
        });
    }

    const mt = document.getElementById('monthlyTarget');
    if (mt) {
        mt.addEventListener('change', (e) => {
            state.targets.monthly = Math.max(1, parseInt(e.target.value) || 600);
            persistAll();
            renderAll();
        });
    }

    // === INITIAL RENDER ===
    renderAll();
});
