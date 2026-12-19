/**
 * 独立于 React 顶层组件树的 20-20-20 护眼番茄钟状态仓
 * 避免每秒 setInterval 触发 2,300+ 行 AppInner 及全部聊天消息重渲染
 */
const DEFAULT_FOCUS_SECONDS = 20 * 60;
const DEFAULT_REST_SECONDS = 20;

let state = {
  secondsLeft: DEFAULT_FOCUS_SECONDS,
  mode: 'focus', // 'focus' | 'rest'
  running: false
};

let timerId = null;
const listeners = new Set();
const restDueListeners = new Set();

function emit() {
  state = { ...state };
  listeners.forEach((fn) => {
    try { fn(); } catch {}
  });
}

function syncInterval() {
  if (state.running && !timerId) {
    timerId = setInterval(() => {
      if (!state.running) return;
      if (state.secondsLeft <= 1) {
        if (state.mode === 'focus') {
          state.mode = 'rest';
          state.secondsLeft = DEFAULT_REST_SECONDS;
          emit();
          restDueListeners.forEach((fn) => {
            try { fn(); } catch {}
          });
        } else {
          state.mode = 'focus';
          state.secondsLeft = DEFAULT_FOCUS_SECONDS;
          emit();
        }
      } else {
        state.secondsLeft -= 1;
        emit();
      }
    }, 1000);
  } else if (!state.running && timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

export function getEyeCareState() {
  return state;
}

export function subscribeEyeCare(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function subscribeEyeCareRestDue(listener) {
  restDueListeners.add(listener);
  return () => restDueListeners.delete(listener);
}

export function startEyeCare() {
  if (!state.running) {
    state.running = true;
    syncInterval();
    emit();
  }
}

export function toggleEyeCareRunning() {
  state.running = !state.running;
  syncInterval();
  emit();
}

export function switchEyeCareMode(nextMode) {
  state.mode = nextMode === 'rest' ? 'rest' : 'focus';
  state.secondsLeft = state.mode === 'rest' ? DEFAULT_REST_SECONDS : DEFAULT_FOCUS_SECONDS;
  state.running = true;
  syncInterval();
  emit();
}

export function formatEyeCareBadge(s = state) {
  if (!s.running) return '';
  const m = String(Math.floor(s.secondsLeft / 60)).padStart(2, '0');
  const sec = String(s.secondsLeft % 60).padStart(2, '0');
  return `${m}:${sec}`;
}
