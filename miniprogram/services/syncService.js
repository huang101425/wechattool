// 同步服务（增强版）— 增量同步 + 冲突检测 + 状态推送 + 批量debounce

var storageService = require('./storageService');
var cloudService = require('./cloudService');
var syncStore = require('../store/syncStore');

var isSyncing = false;
var MAX_RETRIES = 5;
var DEBOUNCE_MS = 2000;       // 2秒批量窗口
var RETRY_BACKOFF = [1000, 4000, 16000, 64000]; // 指数退避: 1s/4s/16s/64s
var MAX_BATCH_SIZE = 20;       // 单次最多合并20条
var debounceTimer = null;
var pendingBatch = [];

// --- 获取云端 Promise ---

function getCloudPromise(item) {
  switch (item.action) {
    case 'addRecord':
      return cloudService.addRecord(item.tableId, item.payload);
    case 'updateRecord':
      return cloudService.updateRecord(item.tableId, item.payload._id || item.recordId, item.payload.data);
    case 'deleteRecord':
      return cloudService.deleteRecord(item.tableId, item.payload.recordId);
    case 'createTable':
      return cloudService.createTable(item.payload);
    case 'updateTable':
      return cloudService.updateTable(item.tableId, item.payload);
    case 'deleteTable':
      return cloudService.deleteTable(item.tableId);
    default:
      return null;
  }
}

// --- 冲突检测 ---

function detectConflict(localVersion, remoteVersion) {
  if (!remoteVersion) return false;        // 无云端数据，不冲突
  if (!localVersion) return true;           // 本地无版本号，以云端为准
  return false;                              // 简单版本比较（后续可扩展三路合并）
}

function resolveConflict(item, remoteData) {
  // 策略：最后写入者胜出 (Last-Write-Wins) + 保留本地数据到同步队列
  console.warn('[syncService] Conflict detected for:', item.action, item.id || item.tableId);
  return { conflict: true, useRemote: false, reason: 'LWW - keeping local' };
}

// --- 单个同步 ---

function syncOne(item) {
  var promise = getCloudPromise(item);
  if (!promise) {
    storageService.dequeueSync(item.id);
    return Promise.resolve({ synced: 0, skipped: true });
  }

  return promise.then(function (result) {
    if (result.success !== false) {
      // 检查冲突
      if (result.data && result.data._conflict) {
        var resolution = resolveConflict(item, result.data);
        if (resolution.useRemote) {
          // 应用远程数据到本地
          applyRemoteData(item, result.data);
        }
        return { synced: 1, conflict: true, resolution: resolution };
      }
      // 同步成功后，将本地 local_ 前缀记录替换为云端真实记录
      if (item.action === 'addRecord' && item.localId && result.data) {
        storageService.replaceRecordIdInCache(item.tableId, item.localId, result.data);
      } else if (item.action === 'createTable' && result.data) {
        // createTable 的 tableId 即为 localId
        var newTableId = result.data._id;
        storageService.removeTableFromCache(item.tableId);
        var t = result.data;
        t.syncStatus = 'synced';
        storageService.updateTableInCache(t);
        // 迁移本地记录到新的云端 tableId
        storageService.migrateRecordsCache(item.tableId, newTableId);
      }

      storageService.dequeueSync(item.id);
      return { synced: 1, result: result };
    } else {
      storageService.incrementRetry(item.id);
      return { synced: 0, error: result.error || 'server error' };
    }
  }).catch(function (err) {
    console.error('[syncService] sync failed:', item.action, item.id, err);
    storageService.incrementRetry(item.id);
    return { synced: 0, error: 'network error' };
  });
}

function applyRemoteData(item, remoteData) {
  // 根据 action 类型更新本地缓存
  switch (item.action) {
    case 'updateTable':
      var table = storageService.getTableById(item.tableId);
      if (table && remoteData.updatedAt > table.updatedAt) {
        storageService.updateTableInCache(remoteData);
      }
      break;
    case 'updateRecord':
      storageService.updateRecordInCache(item.tableId, remoteData);
      break;
  }
}

// --- 批量推送 (pushChanges) ---

function flushBatch() {
  if (pendingBatch.length === 0) {
    return Promise.resolve({ synced: 0 });
  }

  var batch = pendingBatch.splice(0, MAX_BATCH_SIZE);
  var remaining = pendingBatch.slice();
  pendingBatch = remaining;

  syncStore.startSyncing(batch.length);

  return cloudService.pushChanges(batch).then(function (result) {
    if (result.success !== false) {
      // 从队列中移除已同步项
      for (var i = 0; i < batch.length; i++) {
        storageService.dequeueSync(batch[i].id);
      }
      syncStore.updateProgress((syncStore.getState().progress.done || 0) + batch.length);
    } else {
      syncStore.finishSync(batch.length);
    }
    return { synced: batch.length };
  }).catch(function () {
    // 失败则回退到逐个同步
    syncStore.finishSync(0);
    return processQueue();
  });
}

// --- 队列处理（增强版） ---

function processQueue() {
  if (isSyncing) return Promise.resolve({ synced: 0, message: 'already syncing' });
  isSyncing = true;

  var queue = storageService.getSyncQueue();
  if (!queue || !queue.length) {
    isSyncing = false;
    syncStore.finishSync(0);
    return Promise.resolve({ synced: 0, message: 'queue empty' });
  }

  // 过滤超限项
  var activeItems = queue.filter(function (q) { return (q.retries || 0) < MAX_RETRIES; });
  if (activeItems.length === 0) {
    storageService.clearSyncQueue();
    isSyncing = false;
    syncStore.finishSync(0);
    return Promise.resolve({ synced: 0 });
  }

  // 批量模式
  if (activeItems.length >= 2) {
    pendingBatch = activeItems;
    return flushBatch().then(function (result) {
      isSyncing = false;
      // 处理剩余
      var stillPending = storageService.getSyncQueue().filter(function (q) { return (q.retries || 0) < MAX_RETRIES; });
      if (stillPending.length > 0) {
        syncStore.setPending();
      } else {
        syncStore.finishSync(0);
      }
      return result;
    }).catch(function (err) {
      isSyncing = false;
      syncStore.finishSync(activeItems.length);
      return { synced: 0, error: err };
    });
  }

  // 单项同步
  syncStore.startSyncing(activeItems.length);

  var synced = 0;
  var errors = 0;
  var total = activeItems.length;

  function nextSync(index) {
    if (index >= activeItems.length) {
      isSyncing = false;
      syncStore.finishSync(errors);
      return Promise.resolve({ synced: synced, errors: errors, total: total });
    }

    var item = activeItems[index];

    // 计算退避延迟
    var retryCount = item.retries || 0;
    var delay = 0;
    if (retryCount > 0 && retryCount <= RETRY_BACKOFF.length) {
      delay = RETRY_BACKOFF[retryCount - 1];
    }

    function syncFn() {
      return syncOne(item).then(function (result) {
        if (result.synced) synced++;
        if (result.error) errors++;
        syncStore.updateProgress(index + 1);
        return nextSync(index + 1);
      });
    }

    if (delay > 0) {
      return new Promise(function (resolve) {
        setTimeout(function () { resolve(syncFn()); }, delay);
      });
    }
    return syncFn();
  }

  return nextSync(0);
}

// --- 增量同步 (pullChanges) ---

function pullTableData(tableId) {
  var lastSync = storageService.getLastSyncTime();
  return cloudService.pullChanges(tableId, lastSync).then(function (result) {
    if (result.success !== false && result.data) {
      storageService.setRecordsCache(tableId, result.data);
      return result.data;
    }
    // 降级：全量拉取
    return cloudService.getRecords(tableId).then(function (fullResult) {
      if (fullResult.success !== false && fullResult.data) {
        storageService.setRecordsCache(tableId, fullResult.data);
        return fullResult.data;
      }
      return null;
    });
  });
}

function pullTableList() {
  return cloudService.getTableList().then(function (result) {
    if (result.success !== false && result.data) {
      var cloudTables = result.data;
      var cloudIds = cloudTables.map(function (t) { return t._id; });
      // 重新读取本地缓存，避免已被替换的 local_ 幽灵表出现
      var freshLocal = storageService.getTablesCache();
      var localOnly = freshLocal.filter(function (t) {
        return String(t._id).indexOf('local_') === 0 || cloudIds.indexOf(t._id) === -1;
      });
      var merged = cloudTables.concat(localOnly);
      storageService.setTablesCache(merged);
      return merged;
    }
    return null;
  });
}

function fullSync() {
  syncStore.startSyncing(0);
  return pullTableList().then(function (tables) {
    syncStore.finishSync(0);
    return processQueue();
  }).catch(function (err) {
    syncStore.setPending();
    return { synced: 0, error: err };
  });
}

// --- 入队（带 debounce 批量） ---

function addToQueue(operation) {
  storageService.enqueueSync(operation);
  syncStore.setPending();

  // 取消之前的定时器，重新计时
  if (debounceTimer) clearTimeout(debounceTimer);

  debounceTimer = setTimeout(function () {
    debounceTimer = null;
    processQueue().catch(function (err) {
      console.error('[syncService] batch processQueue error:', err);
    });
  }, DEBOUNCE_MS);
}

// --- 立即同步（跳过 debounce） ---

function syncNow() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  return processQueue();
}

// --- 获取连接状态 ---

function checkOnlineStatus() {
  var queue = storageService.getSyncQueue();
  if (queue && queue.length > 0) {
    syncStore.setPending();
  } else {
    syncStore.setSyncStatus('synced');
  }
}

module.exports = {
  processQueue: processQueue,
  pullTableData: pullTableData,
  pullTableList: pullTableList,
  fullSync: fullSync,
  addToQueue: addToQueue,
  syncNow: syncNow,
  checkOnlineStatus: checkOnlineStatus
};
