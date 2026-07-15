// 撤销/重做服务 — 50 步历史栈
var storageService = require('./storageService');

var MAX_UNDO = 50;
var MAX_REDO = 50;

/**
 * 记录一条操作到撤销栈
 * @param {string} tableId
 * @param {string} action   'add' | 'update' | 'delete'
 * @param {Object} meta     操作元数据
 *   add/delete: { record: 完整记录 }
 *   update:     { oldRecord: 旧记录, newRecord: 新记录 }
 */
function pushUndo(tableId, action, meta) {
  var stack = storageService.getUndoStack(tableId);
  stack.push({
    id: 'undo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
    action: action,
    meta: meta,
    timestamp: Date.now()
  });
  while (stack.length > MAX_UNDO) {
    stack.shift();
  }
  return storageService.setUndoStack(tableId, stack);
}

/**
 * 撤销上一步操作
 */
function undoLast(tableId) {
  var stack = storageService.getUndoStack(tableId);
  if (!stack || stack.length === 0) return null;
  var op = stack.pop();
  storageService.setUndoStack(tableId, stack);

  var redoStack = storageService.getRedoStack(tableId);
  redoStack.push(op);
  while (redoStack.length > MAX_REDO) { redoStack.shift(); }
  storageService.setRedoStack(tableId, redoStack);

  return op;
}

/**
 * 重做上一步撤销
 */
function redoLast(tableId) {
  var redoStack = storageService.getRedoStack(tableId);
  if (!redoStack || redoStack.length === 0) return null;
  var op = redoStack.pop();
  storageService.setRedoStack(tableId, redoStack);

  var undoStack = storageService.getUndoStack(tableId);
  undoStack.push(op);
  while (undoStack.length > MAX_UNDO) { undoStack.shift(); }
  storageService.setUndoStack(tableId, undoStack);

  return op;
}

/**
 * 获取撤销/重做状态
 */
function getState(tableId) {
  var undoStack = storageService.getUndoStack(tableId) || [];
  var redoStack = storageService.getRedoStack(tableId) || [];
  return {
    undoCount: undoStack.length,
    redoCount: redoStack.length,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0
  };
}

function clearHistory(tableId) {
  storageService.clearUndoStack(tableId);
  storageService.clearRedoStack(tableId);
}

module.exports = {
  pushUndo: pushUndo,
  undoLast: undoLast,
  redoLast: redoLast,
  getState: getState,
  clearHistory: clearHistory
};
