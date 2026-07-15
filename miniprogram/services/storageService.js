// 本地缓存服务 — 封装 wx.setStorageSync/getStorageSync

var STORAGE_KEYS = require('../constants/index').STORAGE_KEYS;

function safeGet(key, defaultVal) {
  try {
    var raw = wx.getStorageSync(key);
    if (raw) return JSON.parse(raw);
    return defaultVal;
  } catch (e) {
    return defaultVal;
  }
}

function safeSet(key, value) {
  try {
    wx.setStorageSync(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.error('Storage set failed for', key, e);
    return false;
  }
}

// --- Tables Cache ---

function getTablesCache() {
  return safeGet(STORAGE_KEYS.tablesCache, []);
}

function setTablesCache(tables) {
  return safeSet(STORAGE_KEYS.tablesCache, tables);
}

function getTableById(tableId) {
  var tables = getTablesCache();
  for (var i = 0; i < tables.length; i++) {
    if (tables[i]._id === tableId) return tables[i];
  }
  return null;
}

function updateTableInCache(table) {
  var tables = getTablesCache();
  var found = false;
  for (var i = 0; i < tables.length; i++) {
    if (tables[i]._id === table._id) {
      tables[i] = table;
      found = true;
      break;
    }
  }
  if (!found) {
    tables.unshift(table);
  }
  return setTablesCache(tables);
}

function removeTableFromCache(tableId) {
  var tables = getTablesCache();
  var filtered = tables.filter(function (t) { return t._id !== tableId; });
  return setTablesCache(filtered);
}

// --- Records Cache (per table) ---

function _recordsKey(tableId) {
  return STORAGE_KEYS.recordsPrefix + tableId;
}

function getRecordsCache(tableId) {
  return safeGet(_recordsKey(tableId), []);
}

function setRecordsCache(tableId, records) {
  return safeSet(_recordsKey(tableId), records);
}

function _updateTableMeta(tableId, delta) {
  var tables = getTablesCache();
  for (var i = 0; i < tables.length; i++) {
    if (tables[i]._id === tableId) {
      tables[i].recordCount = Math.max(0, (tables[i].recordCount || 0) + delta);
      tables[i].updatedAt = new Date().toISOString();
      break;
    }
  }
  setTablesCache(tables);
}

function addRecordToCache(tableId, record) {
  var records = getRecordsCache(tableId);
  records.unshift(record);
  setRecordsCache(tableId, records);
  _updateTableMeta(tableId, 1);
  return true;
}

function removeRecordFromCache(tableId, recordId) {
  var records = getRecordsCache(tableId);
  var filtered = records.filter(function (r) { return r._id !== recordId; });
  setRecordsCache(tableId, filtered);
  _updateTableMeta(tableId, -1);
  return true;
}

function updateRecordInCache(tableId, record) {
  var records = getRecordsCache(tableId);
  for (var i = 0; i < records.length; i++) {
    if (records[i]._id === record._id) {
      records[i] = record;
      break;
    }
  }
  return setRecordsCache(tableId, records);
}

// 将本地 local_ 前缀记录替换为云端的真实记录（同步成功后使用）
function replaceRecordIdInCache(tableId, oldLocalId, cloudRecord) {
  var records = getRecordsCache(tableId);
  for (var i = 0; i < records.length; i++) {
    if (records[i]._id === oldLocalId) {
      records[i] = cloudRecord;
      return setRecordsCache(tableId, records);
    }
  }
  return false;
}

// --- Sync Queue ---

function getSyncQueue() {
  return safeGet(STORAGE_KEYS.syncQueue, []);
}

function setSyncQueue(queue) {
  return safeSet(STORAGE_KEYS.syncQueue, queue);
}

function enqueueSync(item) {
  var queue = getSyncQueue();
  queue.push({
    id: 'sync_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
    action: item.action,
    tableId: item.tableId,
    localId: item.localId,
    payload: item.payload,
    timestamp: Date.now(),
    retries: 0
  });
  return setSyncQueue(queue);
}

function dequeueSync(itemId) {
  var queue = getSyncQueue();
  var filtered = queue.filter(function (q) { return q.id !== itemId; });
  return setSyncQueue(filtered);
}

function incrementRetry(itemId) {
  var queue = getSyncQueue();
  for (var i = 0; i < queue.length; i++) {
    if (queue[i].id === itemId) {
      queue[i].retries += 1;
      break;
    }
  }
  return setSyncQueue(queue);
}

function clearSyncQueue() {
  return setSyncQueue([]);
}

// --- Last Sync Time ---

function getLastSyncTime() {
  return safeGet(STORAGE_KEYS.lastSyncTime, null);
}

function setLastSyncTime(time) {
  return safeSet(STORAGE_KEYS.lastSyncTime, time || new Date().toISOString());
}

// 迁移记录：当本地表格被云端表格替换时，将旧 tableId 下的记录迁移到新 tableId
function migrateRecordsCache(oldTableId, newTableId) {
  if (!oldTableId || !newTableId || oldTableId === newTableId) return false;
  var oldRecords = getRecordsCache(oldTableId);
  if (!oldRecords || oldRecords.length === 0) return false;
  var newRecords = getRecordsCache(newTableId);
  for (var i = 0; i < oldRecords.length; i++) {
    oldRecords[i].tableId = newTableId;
  }
  var merged = oldRecords.concat(newRecords);
  setRecordsCache(newTableId, merged);
  // 清除旧表记录
  setRecordsCache(oldTableId, []);
  return true;
}

// --- User Settings ---

function getUserSettings() {
  return safeGet(STORAGE_KEYS.userSettings, {
    theme: 'system',
    fontSize: 'medium',
    defaultView: 'table',
    userInfo: {}
  });
}

function setUserSettings(settings) {
  return safeSet(STORAGE_KEYS.userSettings, settings);
}

// --- Draft（草稿） ---

function _draftKey(tableId) {
  return STORAGE_KEYS.draftPrefix + tableId;
}

function getDraft(tableId) {
  return safeGet(_draftKey(tableId), null);
}

function setDraft(tableId, draftData) {
  return safeSet(_draftKey(tableId), draftData);
}

function clearDraft(tableId) {
  return safeSet(_draftKey(tableId), null);
}

// --- Undo Stack（撤销栈，最多 50 步） ---

var MAX_UNDO_STEPS = 50;

function _undoKey(tableId) {
  return STORAGE_KEYS.undoStackPrefix + tableId;
}

function getUndoStack(tableId) {
  return safeGet(_undoKey(tableId), []);
}

function pushUndo(tableId, operation) {
  var stack = getUndoStack(tableId);
  stack.push({
    id: 'undo_' + Date.now(),
    action: operation.action,   // 'add' | 'update' | 'delete'
    data: operation.data,
    reverseData: operation.reverseData,  // 反向操作所需数据
    timestamp: Date.now()
  });
  // 保持最多 50 步
  while (stack.length > MAX_UNDO_STEPS) {
    stack.shift();
  }
  return safeSet(_undoKey(tableId), stack);
}

function popUndo(tableId) {
  var stack = getUndoStack(tableId);
  if (stack.length === 0) return null;
  var op = stack.pop();
  safeSet(_undoKey(tableId), stack);
  return op;
}

function setUndoStack(tableId, stack) {
  return safeSet(_undoKey(tableId), stack);
}

function clearUndoStack(tableId) {
  return safeSet(_undoKey(tableId), []);
}

// --- Redo Stack（重做栈，最多 50 步） ---

function _redoKey(tableId) {
  return STORAGE_KEYS.undoStackPrefix + tableId + '_redo';
}

function getRedoStack(tableId) {
  return safeGet(_redoKey(tableId), []);
}

function setRedoStack(tableId, stack) {
  return safeSet(_redoKey(tableId), stack);
}

function clearRedoStack(tableId) {
  return safeSet(_redoKey(tableId), []);
}

module.exports = {
  getTablesCache: getTablesCache,
  setTablesCache: setTablesCache,
  getTableById: getTableById,
  updateTableInCache: updateTableInCache,
  removeTableFromCache: removeTableFromCache,
  getRecordsCache: getRecordsCache,
  setRecordsCache: setRecordsCache,
  addRecordToCache: addRecordToCache,
  removeRecordFromCache: removeRecordFromCache,
  updateRecordInCache: updateRecordInCache,
  replaceRecordIdInCache: replaceRecordIdInCache,
  migrateRecordsCache: migrateRecordsCache,
  getSyncQueue: getSyncQueue,
  setSyncQueue: setSyncQueue,
  enqueueSync: enqueueSync,
  dequeueSync: dequeueSync,
  incrementRetry: incrementRetry,
  clearSyncQueue: clearSyncQueue,
  getLastSyncTime: getLastSyncTime,
  setLastSyncTime: setLastSyncTime,
  getUserSettings: getUserSettings,
  setUserSettings: setUserSettings,
  getDraft: getDraft,
  setDraft: setDraft,
  clearDraft: clearDraft,
  getUndoStack: getUndoStack,
  pushUndo: pushUndo,
  popUndo: popUndo,
  setUndoStack: setUndoStack,
  clearUndoStack: clearUndoStack,
  getRedoStack: getRedoStack,
  setRedoStack: setRedoStack,
  clearRedoStack: clearRedoStack
};
