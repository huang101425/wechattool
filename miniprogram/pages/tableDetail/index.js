var storageService = require('../../services/storageService');
var cloudService = require('../../services/cloudService');
var syncService = require('../../services/syncService');
var timeUtil = require('../../services/timeUtil');
var csvService = require('../../services/csvService');
var undoService = require('../../services/undoService');

Page({
  data: {
    tableId: '',
    tableName: '',
    columns: [],
    records: [],
    allRecords: [],              // 完整记录（搜索不过滤原始数据）
    groupedRecords: [],
    editData: null,
    editingRecordId: null,

    // 功能开关
    showImportModal: false,
    showPasteArea: false,
    pasteContent: '',
    previewRows: [],
    showColumnEditor: false,
    showSearchBar: false,
    searchKeyword: '',
    batchMode: false,
    viewMode: 'table',           // 'table' | 'card'
    batchRecords: [],            // 批量暂存

    // 撤销/重做状态
    canUndo: false,
    canRedo: false,
    undoCount: 0,
    redoCount: 0,

    // 虚拟列表模式（≥200条自动启用）
    useVirtualList: false,
    VIRTUAL_LIST_THRESHOLD: 200
  },

  onLoad: function (options) {
    var tableId = options.tableId || '';
    var tableName = decodeURIComponent(options.tableName || '表格详情');
    this.setData({ tableId: tableId, tableName: tableName });
    wx.setNavigationBarTitle({ title: tableName });
  },

  onShow: function () {
    this.loadData();
    this.updateUndoState();
  },

  // ==================== 数据加载 ====================

  loadData: function () {
    var tableId = this.data.tableId;
    var table = storageService.getTableById(tableId);
    if (!table) {
      this.setData({
        showTip: true,
        errorTitle: '表格不存在',
        errorContent: '该表格可能已被删除，请返回首页。'
      });
      return;
    }

    var columns = table.columns || [];
    this.setData({ columns: columns, tableName: table.name });
    wx.setNavigationBarTitle({ title: table.name });

    var localRecords = storageService.getRecordsCache(tableId);
    var searchKeyword = this.data.searchKeyword;
    var filtered = searchKeyword ? this.filterRecords(localRecords, columns, searchKeyword) : localRecords;
    var useVL = filtered.length >= this.data.VIRTUAL_LIST_THRESHOLD;
    var grouped = [];
    if (!useVL) {
      grouped = timeUtil.groupRecords(filtered, this.getDateField(columns));
    }
    this.setData({
      records: filtered,
      allRecords: localRecords,
      groupedRecords: grouped,
      useVirtualList: useVL
    });

    var that = this;
    cloudService.getRecords(tableId).then(function (result) {
      if (result.success !== false && result.data) {
        var merged = that.mergeRecords(that.data.allRecords, result.data);
        storageService.setRecordsCache(tableId, merged);
        var filteredMerged = that.data.searchKeyword ? that.filterRecords(merged, columns, that.data.searchKeyword) : merged;
        var useVL = filteredMerged.length >= that.data.VIRTUAL_LIST_THRESHOLD;
        var regGrouped = [];
        if (!useVL) {
          regGrouped = timeUtil.groupRecords(filteredMerged, that.getDateField(columns));
        }
        that.setData({
          records: filteredMerged,
          allRecords: merged,
          groupedRecords: regGrouped,
          useVirtualList: useVL
        });
      }
    }).catch(function () {});
  },

  mergeRecords: function (localRecords, cloudRecords) {
    var map = {};
    localRecords.forEach(function (r) { map[r._id] = r; });
    cloudRecords.forEach(function (r) {
      if (!map[r._id] || r.updatedAt > (map[r._id].updatedAt || '')) {
        map[r._id] = r;
      }
    });
    var result = [];
    Object.keys(map).forEach(function (k) { result.push(map[k]); });
    result.sort(function (a, b) {
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
    return result;
  },

  getDateField: function (columns) {
    for (var i = 0; i < columns.length; i++) {
      if (columns[i].type === 'date') return columns[i].key;
    }
    return 'date';
  },

  // ==================== 搜索过滤 ====================

  filterRecords: function (records, columns, keyword) {
    if (!keyword || !keyword.trim()) return records;
    var kw = keyword.trim().toLowerCase();
    return records.filter(function (r) {
      if (!r.data) return false;
      for (var i = 0; i < columns.length; i++) {
        var val = r.data[columns[i].key];
        if (val !== null && val !== undefined) {
          var strVal = String(val).toLowerCase();
          if (strVal.indexOf(kw) >= 0) return true;
        }
      }
      return false;
    });
  },

  onSearch: function (e) {
    var kw = e.detail.keyword;
    var records = this.data.allRecords;
    var columns = this.data.columns;
    var filtered = kw ? this.filterRecords(records, columns, kw) : records;
    var grouped = timeUtil.groupRecords(filtered, this.getDateField(columns));
    this.setData({ searchKeyword: kw, records: filtered, groupedRecords: grouped });
  },

  onToggleSearch: function () {
    var show = !this.data.showSearchBar;
    this.setData({ showSearchBar: show });
    if (!show) {
      this.onSearch({ detail: { keyword: '' } });
    }
  },

  // ==================== 列编辑器 ====================

  onToggleColumnEditor: function () {
    this.setData({ showColumnEditor: !this.data.showColumnEditor });
  },

  onColumnEditorSave: function (e) {
    var newColumns = e.detail.columns;
    var tableId = this.data.tableId;
    var table = storageService.getTableById(tableId);
    if (table) {
      table.columns = newColumns;
      table.updatedAt = new Date().toISOString();
      storageService.updateTableInCache(table);
      syncService.addToQueue({ action: 'updateTable', tableId: tableId, payload: { columns: newColumns } });
    }
    this.setData({ columns: newColumns, showColumnEditor: false });
    this.loadData();
    wx.showToast({ title: '列设置已更新', icon: 'success' });
  },

  onColumnEditorCancel: function () {
    this.setData({ showColumnEditor: false });
  },

  // ==================== 图表分析 ====================

  onGoChart: function () {
    wx.navigateTo({
      url: '/pages/chart/index?tableId=' + this.data.tableId + '&tableName=' + encodeURIComponent(this.data.tableName)
    });
  },

  onGoAIChat: function () {
    wx.navigateTo({
      url: '/pages/aiChat/index?tableId=' + this.data.tableId + '&tableName=' + encodeURIComponent(this.data.tableName)
    });
  },

  onShareTable: function () {
    wx.navigateTo({
      url: '/pages/shareView/index?tableId=' + this.data.tableId
    });
  },

  // ==================== 视图切换 ====================

  onToggleViewMode: function () {
    var next = this.data.viewMode === 'table' ? 'card' : 'table';
    this.setData({ viewMode: next });
    wx.showToast({ title: next === 'card' ? '卡片视图' : '表格视图', icon: 'none', duration: 1000 });
  },

  // ==================== 批量模式 ====================

  onToggleBatch: function () {
    var next = !this.data.batchMode;
    this.setData({ batchMode: next, batchRecords: [] });
    if (next) {
      wx.showToast({ title: '批量录入模式：连续保存不会清空表单', icon: 'none', duration: 2000 });
    }
  },

  // ==================== Quick Entry ====================

  onQuickSubmit: function (e) {
    var that = this;
    var formData = e.detail.data;
    var attachMedia = e.detail.media || [];
    var tableId = this.data.tableId;
    var editingRecordId = this.data.editingRecordId;
    var isBatch = this.data.batchMode;

    if (editingRecordId) {
      var records = this.data.allRecords;
      var oldRecord = null;
      var targetIndex = -1;
      for (var i = 0; i < records.length; i++) {
        if (records[i]._id === editingRecordId) {
          oldRecord = JSON.parse(JSON.stringify(records[i]));
          records[i].data = formData;
          records[i].media = attachMedia;
          records[i].updatedAt = new Date().toISOString();
          targetIndex = i;
          break;
        }
      }
      // 保存撤销快照（更新需存储新旧两份）
      if (oldRecord && targetIndex >= 0) {
        var newRecordSnap = JSON.parse(JSON.stringify(records[targetIndex]));
        undoService.pushUndo(tableId, 'update', { oldRecord: oldRecord, newRecord: newRecordSnap });
      }

      storageService.setRecordsCache(tableId, records);
      this.data.allRecords = records;
      this.refreshDisplayData(records);

      syncService.addToQueue({ action: 'updateRecord', tableId: tableId, payload: { _id: editingRecordId, data: formData, media: attachMedia } });
      this.setData({ editData: null, editingRecordId: null });
      wx.showToast({ title: '已更新', icon: 'success' });
    } else {
      var newRecord = {
        _id: 'local_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
        tableId: tableId,
        data: JSON.parse(JSON.stringify(formData)),
        media: JSON.parse(JSON.stringify(attachMedia)),
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // 保存撤销快照
      undoService.pushUndo(tableId, 'add', { record: JSON.parse(JSON.stringify(newRecord)) });

      storageService.addRecordToCache(tableId, newRecord);
      var newRecords = storageService.getRecordsCache(tableId);
      this.data.allRecords = newRecords;
      this.refreshDisplayData(newRecords);

      syncService.addToQueue({ action: 'addRecord', tableId: tableId, localId: newRecord._id, payload: { data: formData, media: attachMedia } });

      if (isBatch) {
        this.setData({ editData: null, editingRecordId: null });
        var batchRecords = this.data.batchRecords;
        batchRecords.push(newRecord._id);
        this.setData({ batchRecords: batchRecords });
        wx.showToast({ title: '已保存 (' + batchRecords.length + ')', icon: 'success', duration: 800 });
      } else {
        this.setData({ editData: null, editingRecordId: null });
        wx.showToast({ title: '已保存', icon: 'success' });
      }
    }

    this.updateUndoState();
  },

  onQuickClear: function () {
    if (this.data.batchMode && this.data.batchRecords.length > 0) {
      this.setData({ batchMode: false, batchRecords: [] });
      wx.showToast({ title: '已退出批量模式', icon: 'none' });
    }
    this.setData({ editData: null, editingRecordId: null });
  },

  refreshDisplayData: function (records) {
    var kw = this.data.searchKeyword;
    var filtered = kw ? this.filterRecords(records, this.data.columns, kw) : records;
    var useVL = filtered.length >= this.data.VIRTUAL_LIST_THRESHOLD;
    var grouped = [];
    if (!useVL) {
      grouped = timeUtil.groupRecords(filtered, this.getDateField(this.data.columns));
    }
    this.setData({ records: filtered, groupedRecords: grouped, useVirtualList: useVL });
  },

  // ==================== Record Actions ====================

  onRecordTap: function (e) {
    // 兼容：组件事件 (e.detail.record) 或直接绑定 (e.currentTarget.dataset)
    var record = (e.detail && e.detail.record) ? e.detail.record : e.currentTarget.dataset.recordData;
    if (!record) return;
    this.setData({ editData: record.data, editingRecordId: record._id });
    wx.showToast({ title: '已加载到录入栏，修改后保存', icon: 'none', duration: 2000 });
  },

  onRecordLongPress: function (e) {
    var record = e.detail.record;
    var that = this;
    wx.showActionSheet({
      itemList: ['编辑', '删除'],
      success: function (res) {
        if (res.tapIndex === 0) {
          that.setData({ editData: record.data, editingRecordId: record._id });
          wx.showToast({ title: '已加载到录入栏', icon: 'none' });
        } else if (res.tapIndex === 1) {
          that.confirmDeleteRecord(record);
        }
      }
    });
  },

  confirmDeleteRecord: function (record) {
    var that = this;
    wx.showModal({
      title: '确认删除',
      content: '删除后可在回收站恢复',
      confirmText: '删除',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          that.deleteRecord(record);
        }
      }
    });
  },

  deleteRecord: function (record) {
    var tableId = this.data.tableId;

    // 保存快照用于撤销
    undoService.pushUndo(tableId, 'delete', { record: JSON.parse(JSON.stringify(record)) });

    storageService.removeRecordFromCache(tableId, record._id);
    var records = storageService.getRecordsCache(tableId);
    this.data.allRecords = records;
    this.refreshDisplayData(records);

    syncService.addToQueue({ action: 'deleteRecord', tableId: tableId, payload: { recordId: record._id } });
    this.updateUndoState();
    wx.showToast({ title: '已删除', icon: 'success' });
  },

  // ==================== 撤销 / 重做 ====================

  updateUndoState: function () {
    var state = undoService.getState(this.data.tableId);
    this.setData({
      canUndo: state.canUndo,
      canRedo: state.canRedo,
      undoCount: state.undoCount,
      redoCount: state.redoCount
    });
  },

  onUndo: function () {
    var tableId = this.data.tableId;
    var op = undoService.undoLast(tableId);
    if (!op) {
      wx.showToast({ title: '没有可撤销的操作', icon: 'none' });
      return;
    }
    var meta = op.meta;
    if (op.action === 'add') {
      // 撤销添加 = 删除该记录
      storageService.removeRecordFromCache(tableId, meta.record._id);
    } else if (op.action === 'update') {
      // 撤销更新 = 恢复旧记录
      storageService.updateRecordInCache(tableId, meta.oldRecord);
    } else if (op.action === 'delete') {
      // 撤销删除 = 恢复记录
      storageService.addRecordToCache(tableId, meta.record);
    }
    var records = storageService.getRecordsCache(tableId);
    this.data.allRecords = records;
    this.refreshDisplayData(records);
    this.updateUndoState();
    wx.showToast({ title: '已撤销', icon: 'success' });
  },

  onRedo: function () {
    var tableId = this.data.tableId;
    var op = undoService.redoLast(tableId);
    if (!op) {
      wx.showToast({ title: '没有可重做的操作', icon: 'none' });
      return;
    }
    var meta = op.meta;
    if (op.action === 'add') {
      // 重做添加 = 再次添加该记录
      var r = JSON.parse(JSON.stringify(meta.record));
      r._id = 'redo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
      r.createdAt = new Date().toISOString();
      r.updatedAt = new Date().toISOString();
      storageService.addRecordToCache(tableId, r);
    } else if (op.action === 'update') {
      // 重做更新 = 恢复为更新后的记录
      storageService.updateRecordInCache(tableId, meta.newRecord);
    } else if (op.action === 'delete') {
      // 重做删除 = 再次删除
      storageService.removeRecordFromCache(tableId, meta.record._id);
    }
    var records = storageService.getRecordsCache(tableId);
    this.data.allRecords = records;
    this.refreshDisplayData(records);
    this.updateUndoState();
    wx.showToast({ title: '已重做', icon: 'success' });
  },

  // ==================== Export ====================

  onExportTap: function () {
    var records = this.data.allRecords;
    if (!records || records.length === 0) {
      wx.showToast({ title: '没有数据可导出', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '生成文件中...' });
    var that = this;
    try {
      var csvContent = csvService.recordsToCSV(records, this.data.columns);
      var fileName = this.data.tableName || 'table_data';

      csvService.exportCSVFile(fileName, csvContent).then(function () {
        wx.hideLoading();
      }).catch(function () {
        wx.hideLoading();
        wx.showToast({ title: '导出失败', icon: 'none' });
      });
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '导出失败', icon: 'none' });
    }
  },

  // ==================== Import ====================

  onImportTap: function () {
    this.setData({ showImportModal: true, showPasteArea: false, pasteContent: '', previewRows: [] });
  },

  onImportClose: function () {
    this.setData({ showImportModal: false });
  },

  onImportFromFile: function () {
    var that = this;
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['csv', 'txt'],
      success: function (res) {
        var filePath = res.tempFiles[0].path;
        var fs = wx.getFileSystemManager();
        var content = fs.readFileSync(filePath, 'utf8');
        that.parseAndImportCSV(content);
      },
      fail: function () {
        wx.showToast({ title: '未选择文件', icon: 'none' });
      }
    });
  },

  onImportFromClipboard: function () {
    var that = this;
    wx.getClipboardData({
      success: function (res) {
        if (res.data && res.data.trim()) {
          that.setData({ showPasteArea: true, pasteContent: res.data });
          that.previewCSV(res.data);
        } else {
          that.setData({ showPasteArea: true, pasteContent: '' });
        }
      },
      fail: function () {
        that.setData({ showPasteArea: true, pasteContent: '' });
      }
    });
  },

  onPasteInput: function (e) {
    var content = e.detail.value;
    this.setData({ pasteContent: content });
    this.previewCSV(content);
  },

  previewCSV: function (content) {
    if (!content || !content.trim()) {
      this.setData({ previewRows: [] });
      return;
    }
    var parsed = csvService.parseCSV(content);
    if (parsed.headers.length === 0) {
      this.setData({ previewRows: [] });
      return;
    }
    var preview = [parsed.headers];
    parsed.rows.forEach(function (r) { preview.push(Object.values(r)); });
    this.setData({ previewRows: preview });
  },

  onImportCancel: function () {
    this.setData({ showPasteArea: false, pasteContent: '', previewRows: [] });
  },

  onImportConfirm: function () {
    var that = this;
    var parsed = csvService.parseCSV(this.data.pasteContent);
    if (!parsed.rows.length) {
      wx.showToast({ title: '无有效数据', icon: 'none' });
      return;
    }

    var mapped = csvService.mapCSVToColumns(parsed, this.data.columns);

    wx.showLoading({ title: '导入中...' });

    cloudService.batchAddRecords(this.data.tableId, mapped).then(function (result) {
      wx.hideLoading();
      if (result.success !== false) {
        var count = result.data ? result.data.imported : mapped.length;
        wx.showToast({ title: '成功导入 ' + count + ' 条', icon: 'success' });
        that.setData({ showImportModal: false, showPasteArea: false, pasteContent: '', previewRows: [] });
        that.loadData();
      } else {
        wx.showToast({ title: '导入失败', icon: 'none' });
      }
    }).catch(function () {
      wx.hideLoading();
      wx.showToast({ title: '网络错误，请重试', icon: 'none' });
    });
  },

  parseAndImportCSV: function (content) {
    var parsed = csvService.parseCSV(content);
    if (!parsed.rows.length) {
      wx.showToast({ title: '文件中无有效数据', icon: 'none' });
      return;
    }

    var that = this;
    var mapped = csvService.mapCSVToColumns(parsed, this.data.columns);

    wx.showModal({
      title: '确认导入',
      content: '将从 ' + (parsed.headers[0] || '文件') + ' 导入 ' + parsed.rows.length + ' 条数据',
      confirmText: '导入',
      confirmColor: '#4F8CFF',
      success: function (res) {
        if (res.confirm) {
          wx.showLoading({ title: '导入中...' });
          cloudService.batchAddRecords(that.data.tableId, mapped).then(function (result) {
            wx.hideLoading();
            if (result.success !== false) {
              var count = result.data ? result.data.imported : mapped.length;
              wx.showToast({ title: '成功导入 ' + count + ' 条', icon: 'success' });
              that.setData({ showImportModal: false });
              that.loadData();
            } else {
              wx.showToast({ title: '导入失败', icon: 'none' });
            }
          }).catch(function () {
            wx.hideLoading();
            wx.showToast({ title: '网络错误', icon: 'none' });
          });
        }
      }
    });
  }
});
