// ==========================================
// 1. 포모도로 타이머 기능 (사용자 지정 시간 조절 지원)
// ==========================================
let focusMinutes = 25;
let breakMinutes = 5;

let timeLeft = focusMinutes * 60;
let timerId = null;
let endTime = null; // 백그라운드 탭 쓰로틀링 방지용 절대 종료 시각 (ms)
let isFocusMode = true;
let pomodoroCount = 0;

// 요일별 완료 횟수 배열 (일, 월, 화, 수, 목, 금, 토)
let weeklyStats = [0, 0, 0, 0, 0, 0, 0];
let chartInstance = null;

const timerDisplay = document.getElementById('timer-display');
const startBtn = document.getElementById('start-btn');
const pauseBtn = document.getElementById('pause-btn');
const resetBtn = document.getElementById('reset-btn');
const modeFocusBtn = document.getElementById('mode-focus');
const modeBreakBtn = document.getElementById('mode-break');
const pomodoroCountSpan = document.getElementById('pomodoro-count');
const focusMinutesInput = document.getElementById('focus-minutes-input');
const breakMinutesInput = document.getElementById('break-minutes-input');
const applySettingsBtn = document.getElementById('apply-settings-btn');

function updateModeButtonLabels() {
    modeFocusBtn.textContent = `집중 모드 (${focusMinutes}분)`;
    modeBreakBtn.textContent = `휴식 모드 (${breakMinutes}분)`;
}

function applyTimerSettings() {
    const newFocus = parseInt(focusMinutesInput.value, 10);
    const newBreak = parseInt(breakMinutesInput.value, 10);

    if (isNaN(newFocus) || newFocus < 1 || newFocus > 180) {
        alert('집중 시간은 1분 ~ 180분 사이로 입력해주세요.');
        focusMinutesInput.value = focusMinutes;
        return;
    }
    if (isNaN(newBreak) || newBreak < 1 || newBreak > 60) {
        alert('휴식 시간은 1분 ~ 60분 사이로 입력해주세요.');
        breakMinutesInput.value = breakMinutes;
        return;
    }

    focusMinutes = newFocus;
    breakMinutes = newBreak;
    updateModeButtonLabels();
    resetTimer();
    saveData();
}

function updateTimerDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;

    const formattedMinutes = String(minutes).padStart(2, '0');
    const formattedSeconds = String(seconds).padStart(2, '0');

    timerDisplay.textContent = `${formattedMinutes}:${formattedSeconds}`;
    document.title = `${formattedMinutes}:${formattedSeconds} - 포모도로 타이머`;
}

function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}

function sendNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
        const notification = new Notification(title, { body });
        notification.onclick = () => {
            window.focus();
            notification.close();
        };
    } else {
        // 권한이 없거나 미지원 환경일 경우 기존 브라우저 알림으로 대체
        alert(`${title}\n${body}`);
    }
}

function handleTimerComplete() {
    clearInterval(timerId);
    timerId = null;
    endTime = null;

    if (isFocusMode) {
        pomodoroCount++;
        pomodoroCountSpan.textContent = pomodoroCount;

        // 오늘 요일(0:일 ~ 6:토)에 해당하는 통계 1 증가
        const todayIndex = new Date().getDay();
        weeklyStats[todayIndex]++;

        saveData();
        updateChart();

        sendNotification('🍅 집중 시간 완료!', `${focusMinutes}분 집중 시간이 끝났습니다! ${breakMinutes}분간 휴식하세요.`);
        switchMode(false);
    } else {
        sendNotification('☕ 휴식 시간 완료!', `${breakMinutes}분 휴식 시간이 끝났습니다! 다시 집중해볼까요?`);
        switchMode(true);
    }
}

// Date.now() 기준으로 실제 경과 시간을 계산하여 백그라운드 쓰로틀링 오차 제거
function syncTimer() {
    if (endTime === null) return;

    const remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    timeLeft = remaining;
    updateTimerDisplay();

    if (timeLeft <= 0) {
        handleTimerComplete();
    }
}

function startTimer() {
    if (timerId !== null) return;

    // 타이머 시작 시 Windows(OS) 알림 권한 요청
    requestNotificationPermission();

    // 시작 시점의 실제 시스템 시각 기준으로 종료 시각 고정
    endTime = Date.now() + timeLeft * 1000;
    timerId = setInterval(syncTimer, 250);
}

function pauseTimer() {
    if (timerId !== null) {
        if (endTime !== null) {
            timeLeft = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
            updateTimerDisplay();
        }
        clearInterval(timerId);
        timerId = null;
        endTime = null;
    }
}

// 다른 앱이나 탭에서 돌아왔을 때 즉시 남은 시간 동기화
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && timerId !== null) {
        syncTimer();
    }
});

function resetTimer() {
    pauseTimer();
    timeLeft = isFocusMode ? focusMinutes * 60 : breakMinutes * 60;
    updateTimerDisplay();
}

function switchMode(focusMode) {
    pauseTimer();
    isFocusMode = focusMode;

    if (isFocusMode) {
        timeLeft = focusMinutes * 60;
        modeFocusBtn.classList.add('active');
        modeBreakBtn.classList.remove('active');
        timerDisplay.style.color = '#d95550';
    } else {
        timeLeft = breakMinutes * 60;
        modeBreakBtn.classList.add('active');
        modeFocusBtn.classList.remove('active');
        timerDisplay.style.color = '#4a90e2';
    }

    updateTimerDisplay();
}

startBtn.addEventListener('click', startTimer);
pauseBtn.addEventListener('click', pauseTimer);
resetBtn.addEventListener('click', resetTimer);
modeFocusBtn.addEventListener('click', () => switchMode(true));
modeBreakBtn.addEventListener('click', () => switchMode(false));
applySettingsBtn.addEventListener('click', applyTimerSettings);


// ==========================================
// 2. 할 일(To-Do) 목록 관리 기능
// ==========================================
let todos = [];

const todoInput = document.getElementById('todo-input');
const addTodoBtn = document.getElementById('add-todo-btn');
const todoList = document.getElementById('todo-list');

function renderTodos() {
    todoList.innerHTML = '';

    todos.forEach((todo, index) => {
        const li = document.createElement('li');
        li.className = 'todo-item';
        if (todo.completed) {
            li.classList.add('completed');
        }

        const leftDiv = document.createElement('div');
        leftDiv.className = 'todo-left';
        leftDiv.addEventListener('click', () => toggleTodo(index));

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = todo.completed;

        const textSpan = document.createElement('span');
        textSpan.textContent = todo.text;

        leftDiv.appendChild(checkbox);
        leftDiv.appendChild(textSpan);

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.textContent = '삭제';
        deleteBtn.addEventListener('click', () => deleteTodo(index));

        li.appendChild(leftDiv);
        li.appendChild(deleteBtn);
        todoList.appendChild(li);
    });
}

function addTodo() {
    const text = todoInput.value.trim();
    if (text === '') {
        alert('할 일을 입력해주세요!');
        return;
    }

    todos.push({
        text: text,
        completed: false
    });

    todoInput.value = '';
    saveData();
    renderTodos();
}

function toggleTodo(index) {
    todos[index].completed = !todos[index].completed;
    saveData();
    renderTodos();
}

function deleteTodo(index) {
    todos.splice(index, 1);
    saveData();
    renderTodos();
}

addTodoBtn.addEventListener('click', addTodo);
todoInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        addTodo();
    }
});


// ==========================================
// 3. 브라우저 로컬 스토리지(Local Storage) 연동
// ==========================================
const STORAGE_KEY_TODOS = 'web_pomodoro_todos';
const STORAGE_KEY_COUNT = 'web_pomodoro_count';
const STORAGE_KEY_WEEKLY = 'web_pomodoro_weekly';
const STORAGE_KEY_SETTINGS = 'web_pomodoro_settings';

function saveData() {
    localStorage.setItem(STORAGE_KEY_TODOS, JSON.stringify(todos));
    localStorage.setItem(STORAGE_KEY_COUNT, String(pomodoroCount));
    localStorage.setItem(STORAGE_KEY_WEEKLY, JSON.stringify(weeklyStats));
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify({
        focusMinutes,
        breakMinutes
    }));
}

function loadData() {
    const savedTodos = localStorage.getItem(STORAGE_KEY_TODOS);
    const savedCount = localStorage.getItem(STORAGE_KEY_COUNT);
    const savedWeekly = localStorage.getItem(STORAGE_KEY_WEEKLY);
    const savedSettings = localStorage.getItem(STORAGE_KEY_SETTINGS);

    if (savedTodos !== null) {
        todos = JSON.parse(savedTodos);
    }

    if (savedCount !== null) {
        pomodoroCount = parseInt(savedCount, 10) || 0;
        pomodoroCountSpan.textContent = pomodoroCount;
    }

    if (savedWeekly !== null) {
        weeklyStats = JSON.parse(savedWeekly);
    }

    if (savedSettings !== null) {
        const parsed = JSON.parse(savedSettings);
        focusMinutes = parseInt(parsed.focusMinutes, 10) || 25;
        breakMinutes = parseInt(parsed.breakMinutes, 10) || 5;
        focusMinutesInput.value = focusMinutes;
        breakMinutesInput.value = breakMinutes;
        timeLeft = isFocusMode ? focusMinutes * 60 : breakMinutes * 60;
    }
    updateModeButtonLabels();
}


// ==========================================
// 4. Chart.js를 활용한 주간 통계 차트
// ==========================================
function initChart() {
    const ctx = document.getElementById('weeklyChart').getContext('2d');
    chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['일', '월', '화', '수', '목', '금', '토'],
            datasets: [{
                label: '완료한 포모도로 (회)',
                data: weeklyStats,
                backgroundColor: '#d95550',
                borderRadius: 6
            }]
        },
        options: {
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

function updateChart() {
    if (chartInstance) {
        chartInstance.data.datasets[0].data = weeklyStats;
        chartInstance.update();
    }
}

// 초기 실행
loadData();
updateTimerDisplay();
renderTodos();
initChart();
