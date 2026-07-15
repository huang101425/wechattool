// 云端服务 — 封装拆分后的云函数调用

function callCloud(name, type, data) {
  return wx.cloud.callFunction({
    name: name,
    data: {
      type: type,
      data: data
    }
  });
}

function handleResult(resp) {
  if (resp && resp.result) {
    return resp.result;
  }
  return { success: false, error: 'No result from cloud function' };
}

function handleError(err) {
  var msg = (err && err.errMsg) ? err.errMsg : String(err);
  if (msg.indexOf('Environment not found') >= 0) {
    return { success: false, error: 'env_not_found', message: '云环境未配置' };
  }
  if (msg.indexOf('FunctionName') >= 0) {
    return { success: false, error: 'func_not_found', message: '云函数未部署' };
  }
  return { success: false, error: msg };
}

// --- Table APIs (tableService) ---

function getTableList() {
  return callCloud('tableService', 'getList').then(handleResult).catch(handleError);
}

function createTable(tableData) {
  return callCloud('tableService', 'create', tableData).then(handleResult).catch(handleError);
}

function updateTable(tableId, updates) {
  return callCloud('tableService', 'update', { tableId: tableId, updates: updates }).then(handleResult).catch(handleError);
}

function deleteTable(tableId) {
  return callCloud('tableService', 'remove', { tableId: tableId }).then(handleResult).catch(handleError);
}

function getDeletedTables() {
  return callCloud('tableService', 'getDeleted').then(handleResult).catch(handleError);
}

function restoreTable(tableId) {
  return callCloud('tableService', 'restore', { tableId: tableId }).then(handleResult).catch(handleError);
}

function purgeTable(tableId) {
  return callCloud('tableService', 'purge', { tableId: tableId }).then(handleResult).catch(handleError);
}

function getArchivedTables() {
  return callCloud('tableService', 'getArchived').then(handleResult).catch(handleError);
}

function archiveTable(tableId) {
  return callCloud('tableService', 'archive', { tableId: tableId }).then(handleResult).catch(handleError);
}

function unarchiveTable(tableId) {
  return callCloud('tableService', 'unarchive', { tableId: tableId }).then(handleResult).catch(handleError);
}

// --- Record APIs (recordService) ---

function getRecords(tableId) {
  return callCloud('recordService', 'getList', { tableId: tableId }).then(handleResult).catch(handleError);
}

function addRecord(tableId, recordData) {
  return callCloud('recordService', 'create', { tableId: tableId, data: recordData }).then(handleResult).catch(handleError);
}

function updateRecord(tableId, recordId, recordData) {
  return callCloud('recordService', 'update', { tableId: tableId, recordId: recordId, data: recordData }).then(handleResult).catch(handleError);
}

function deleteRecord(tableId, recordId) {
  return callCloud('recordService', 'remove', { tableId: tableId, recordId: recordId }).then(handleResult).catch(handleError);
}

function batchAddRecords(tableId, records) {
  return callCloud('recordService', 'batchAdd', { tableId: tableId, records: records }).then(handleResult).catch(handleError);
}

function getDeletedRecords(tableId) {
  return callCloud('recordService', 'getDeleted', { tableId: tableId }).then(handleResult).catch(handleError);
}

function restoreRecord(tableId, recordId) {
  return callCloud('recordService', 'restore', { tableId: tableId, recordId: recordId }).then(handleResult).catch(handleError);
}

function purgeRecord(recordId) {
  return callCloud('recordService', 'purge', { recordId: recordId }).then(handleResult).catch(handleError);
}

function searchRecords(tableId, keyword) {
  return callCloud('recordService', 'search', { tableId: tableId, keyword: keyword }).then(handleResult).catch(handleError);
}

// --- Sync APIs (syncService) ---

function pushChanges(operations) {
  return callCloud('syncService', 'pushChanges', { operations: operations }).then(handleResult).catch(handleError);
}

function pullChanges(tableId, since) {
  return callCloud('syncService', 'pullChanges', { tableId: tableId, since: since }).then(handleResult).catch(handleError);
}

// --- Export APIs (exportService) ---

function exportCSV(tableId) {
  return callCloud('exportService', 'toCSV', { tableId: tableId }).then(handleResult).catch(handleError);
}

// --- Cleanup APIs (cleanupService) ---

function purgeExpiredRecords() {
  return callCloud('cleanupService', 'purgeOldDeleted').then(handleResult).catch(handleError);
}

// --- AI APIs (aiService) ---

function callAIService(type, data) {
  return callCloud('aiService', type, data);
}

module.exports = {
  callAIService: callAIService,
  getTableList: getTableList,
  createTable: createTable,
  updateTable: updateTable,
  deleteTable: deleteTable,
  getDeletedTables: getDeletedTables,
  restoreTable: restoreTable,
  purgeTable: purgeTable,
  getArchivedTables: getArchivedTables,
  archiveTable: archiveTable,
  unarchiveTable: unarchiveTable,
  getRecords: getRecords,
  addRecord: addRecord,
  updateRecord: updateRecord,
  deleteRecord: deleteRecord,
  batchAddRecords: batchAddRecords,
  getDeletedRecords: getDeletedRecords,
  restoreRecord: restoreRecord,
  purgeRecord: purgeRecord,
  searchRecords: searchRecords,
  pushChanges: pushChanges,
  pullChanges: pullChanges,
  exportCSV: exportCSV,
  purgeExpiredRecords: purgeExpiredRecords
};
