// ==========================================
// 1. 포모도로 타이머 기능
// ==========================================
const FOCUS_TIME = 25 * 60; // 25분 (초 단위)
const BREAK_TIME = 5 * 60;  // 5분 (초 단위)

let timeLeft = FOCUS_TIME;
let timerId = null;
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

function updateTimerDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;

    const formattedMinutes = String(minutes).padStart(2, '0');
    const formattedSeconds = String(seconds).padStart(2, '0');

    timerDisplay.textContent = `${formattedMinutes}:${formattedSeconds}`;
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

function startTimer() {
    if (timerId !== null) return;

    // 타이머 시작 시 Windows(OS) 알림 권한 요청
    requestNotificationPermission();

    timerId = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();

        if (timeLeft <= 0) {
            clearInterval(timerId);
            timerId = null;

            if (isFocusMode) {
                pomodoroCount++;
                pomodoroCountSpan.textContent = pomodoroCount;

                // 오늘 요일(0:일 ~ 6:토)에 해당하는 통계 1 증가
                const todayIndex = new Date().getDay();
                weeklyStats[todayIndex]++;

                saveData();
                updateChart();

                sendNotification('🍅 집중 시간 완료!', '25분 집중 시간이 끝났습니다! 5분간 휴식하세요.');
                switchMode(false);
            } else {
                sendNotification('☕ 휴식 시간 완료!', '5분 휴식 시간이 끝났습니다! 다시 집중해볼까요?');
                switchMode(true);
            }
        }
    }, 1000);
}

function pauseTimer() {
    if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
    }
}

function resetTimer() {
    pauseTimer();
    timeLeft = isFocusMode ? FOCUS_TIME : BREAK_TIME;
    updateTimerDisplay();
}

function switchMode(focusMode) {
    pauseTimer();
    isFocusMode = focusMode;

    if (isFocusMode) {
        timeLeft = FOCUS_TIME;
        modeFocusBtn.classList.add('active');
        modeBreakBtn.classList.remove('active');
        timerDisplay.style.color = '#d95550';
    } else {
        timeLeft = BREAK_TIME;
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

function saveData() {
    localStorage.setItem(STORAGE_KEY_TODOS, JSON.stringify(todos));
    localStorage.setItem(STORAGE_KEY_COUNT, String(pomodoroCount));
    localStorage.setItem(STORAGE_KEY_WEEKLY, JSON.stringify(weeklyStats));
}

function loadData() {
    const savedTodos = localStorage.getItem(STORAGE_KEY_TODOS);
    const savedCount = localStorage.getItem(STORAGE_KEY_COUNT);
    const savedWeekly = localStorage.getItem(STORAGE_KEY_WEEKLY);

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
