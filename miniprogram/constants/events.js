// 跨页面事件常量

module.exports = {
  // 表格相关
  TABLE_CREATED: 'table:created',
  TABLE_UPDATED: 'table:updated',
  TABLE_DELETED: 'table:deleted',
  TABLE_ARCHIVED: 'table:archived',
  TABLE_RESTORED: 'table:restored',

  // 记录相关
  RECORD_ADDED: 'record:added',
  RECORD_UPDATED: 'record:updated',
  RECORD_DELETED: 'record:deleted',
  RECORD_BATCH_ADDED: 'record:batchAdded',

  // 同步相关
  SYNC_STARTED: 'sync:started',
  SYNC_PROGRESS: 'sync:progress',
  SYNC_COMPLETED: 'sync:completed',
  SYNC_FAILED: 'sync:failed',

  // 设置相关
  SETTINGS_CHANGED: 'settings:changed',
  THEME_CHANGED: 'theme:changed',
  FONT_SIZE_CHANGED: 'fontSize:changed'
};
