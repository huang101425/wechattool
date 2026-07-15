var storageService = require('../../services/storageService');
var timeUtil = require('../../services/timeUtil');
var shareService = require('../../services/shareService');

Page({
  data: {
    tableId: '',
    tableName: '',
    table: null,
    records: [],
    groupedRecords: [],
    columns: [],
    loading: true
  },

  onLoad: function (options) {
    var tableId = options.tableId || '';
    if (!tableId) {
      this.setError('参数错误', '未指定表格ID');
      return;
    }
    this.setData({ tableId: tableId });
    this.loadTable();
  },

  loadTable: function () {
    var table = storageService.getTableById(this.data.tableId);
    if (!table) {
      this.setError('表格不存在', '该表格可能已被删除或归档。');
      return;
    }
    var records = storageService.getRecordsCache(this.data.tableId) || [];
    var columns = table.columns || [];
    var grouped = timeUtil.groupRecords(records, this.getDateField(columns));

    this.setData({
      table: table,
      tableName: table.name,
      columns: columns,
      records: records,
      groupedRecords: grouped,
      loading: false
    });

    wx.setNavigationBarTitle({ title: table.name + ' - 分享视图' });
  },

  getDateField: function (columns) {
    for (var i = 0; i < columns.length; i++) {
      if (columns[i].type === 'date') return columns[i].key;
    }
    return 'date';
  },

  setError: function (title, content) {
    this.setData({ loading: false, errorTitle: title, errorContent: content });
  },

  onShareAppMessage: function () {
    var params = shareService.getShareParams(this.data.table);
    return params;
  }
});
