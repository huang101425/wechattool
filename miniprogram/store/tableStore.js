// 表格状态管理 — 基于 EventEmitter 的轻量 Store

var storageService = require('../services/storageService');
var cloudService = require('../services/cloudService');

var listeners = [];
var state = {
  tables: [],
  loading: false,
  error: null
};

function getState() {
  return state;
}

function setState(partial) {
  var keys = Object.keys(partial);
  var changed = false;
  for (var i = 0; i < keys.length; i++) {
    if (state[keys[i]] !== partial[keys[i]]) {
      state[keys[i]] = partial[keys[i]];
      changed = true;
    }
  }
  if (changed) notify();
}

function subscribe(fn) {
  listeners.push(fn);
  return function unsubscribe() {
    listeners = listeners.filter(function (l) { return l !== fn; });
  };
}

function notify() {
  var snapshot = { tables: state.tables.slice(), loading: state.loading, error: state.error };
  for (var i = 0; i < listeners.length; i++) {
    try { listeners[i](snapshot); } catch (e) { console.error('[tableStore] listener error:', e); }
  }
}

// --- Actions ---

function loadTables() {
  // 1) 先展示本地缓存
  var local = storageService.getTablesCache();
  setState({ tables: local, loading: local.length === 0 });

  // 2) 异步拉取云端
  cloudService.getTableList().then(function (result) {
    if (result.success !== false && result.data) {
      storageService.setTablesCache(result.data);
      setState({ tables: result.data, loading: false, error: null });
    } else {
      setState({ loading: false, error: result.message || '加载失败' });
    }
  }).catch(function (err) {
    setState({ loading: false, error: err && err.errMsg ? err.errMsg : '网络错误' });
  });
}

function addTableLocally(table) {
  storageService.updateTableInCache(table);
  setState({ tables: storageService.getTablesCache() });
}

function removeTableLocally(tableId) {
  storageService.removeTableFromCache(tableId);
  setState({ tables: storageService.getTablesCache() });
}

function updateTableLocally(table) {
  storageService.updateTableInCache(table);
  setState({ tables: storageService.getTablesCache() });
}

function refreshFromCache() {
  setState({ tables: storageService.getTablesCache() });
}

module.exports = {
  getState: getState,
  subscribe: subscribe,
  loadTables: loadTables,
  addTableLocally: addTableLocally,
  removeTableLocally: removeTableLocally,
  updateTableLocally: updateTableLocally,
  refreshFromCache: refreshFromCache
};
