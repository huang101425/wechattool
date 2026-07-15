// 同步状态管理 — 追踪同步进度与状态

var storageService = require('../services/storageService');

var listeners = [];
var state = {
  status: 'synced',     // 'synced' | 'syncing' | 'pending' | 'offline'
  progress: { done: 0, total: 0 },
  lastSyncTime: null,
  errors: 0
};

function getState() {
  return state;
}

function setState(partial) {
  var keys = Object.keys(partial);
  for (var i = 0; i < keys.length; i++) {
    state[keys[i]] = partial[keys[i]];
  }
  notify();
}

function subscribe(fn) {
  listeners.push(fn);
  return function unsubscribe() {
    listeners = listeners.filter(function (l) { return l !== fn; });
  };
}

function notify() {
  var snapshot = {
    status: state.status,
    progress: { done: state.progress.done, total: state.progress.total },
    lastSyncTime: state.lastSyncTime,
    errors: state.errors
  };
  for (var i = 0; i < listeners.length; i++) {
    try { listeners[i](snapshot); } catch (e) { console.error('[syncStore] listener error:', e); }
  }
}

// --- Actions ---

function setSyncStatus(status, progress) {
  var partial = { status: status };
  if (progress) partial.progress = { done: progress.done || 0, total: progress.total || 0 };
  setState(partial);
}

function startSyncing(total) {
  setState({ status: 'syncing', progress: { done: 0, total: total || 0 } });
}

function updateProgress(done) {
  setState({ progress: { done: done, total: state.progress.total } });
}

function finishSync(errors) {
  setState({
    status: errors > 0 ? 'pending' : 'synced',
    progress: { done: state.progress.total, total: state.progress.total },
    lastSyncTime: new Date().toISOString(),
    errors: errors || 0
  });
  storageService.setLastSyncTime(state.lastSyncTime);
}

function setOffline() {
  setState({ status: 'offline' });
}

function setPending() {
  var queue = storageService.getSyncQueue();
  if (queue && queue.length > 0) {
    setState({ status: 'pending', progress: { done: 0, total: queue.length } });
  }
}

function refresh() {
  state.lastSyncTime = storageService.getLastSyncTime();
  var queue = storageService.getSyncQueue();
  if (queue && queue.length > 0) {
    state.status = 'pending';
  }
  notify();
}

module.exports = {
  getState: getState,
  subscribe: subscribe,
  setSyncStatus: setSyncStatus,
  startSyncing: startSyncing,
  updateProgress: updateProgress,
  finishSync: finishSync,
  setOffline: setOffline,
  setPending: setPending,
  refresh: refresh
};
