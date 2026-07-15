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

  // 2) 异步拉取云端，与本地合并而非覆盖
  cloudService.getTableList().then(function (result) {
    if (result.success !== false && result.data) {
      var cloudTables = result.data;
      var cloudIds = cloudTables.map(function (t) { return t._id; });
      // 重新读取本地缓存（而非使用 onLoad 时的旧快照），避免已被替换的 local_ 幽灵表出现
      var freshLocal = storageService.getTablesCache();
      var localOnly = freshLocal.filter(function (t) {
        return String(t._id).indexOf('local_') === 0 || cloudIds.indexOf(t._id) === -1;
      });
      var merged = cloudTables.concat(localOnly);
      storageService.setTablesCache(merged);
      setState({ tables: merged, loading: false, error: null });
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
  // 如果已有缓存数据，不要再显示 loading 骨架屏
  var tables = storageService.getTablesCache();
  setState({ tables: tables, loading: tables.length === 0 && state.tables.length === 0, error: null });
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
