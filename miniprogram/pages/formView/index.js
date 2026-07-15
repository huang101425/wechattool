var storageService = require('../../services/storageService');
var syncService = require('../../services/syncService');

Page({
  data: {
    tableId: '',
    tableName: '',
    columns: [],
    formData: {},
    submitting: false,
    submitted: false,
    errorTitle: '',
    errorContent: ''
  },

  onLoad: function (options) {
    var tableId = options.tableId || '';
    if (!tableId) {
      this.setError('无效链接', '请从正确的分享链接进入。');
      return;
    }
    this.setData({ tableId: tableId });
    this.loadTable();
  },

  loadTable: function () {
    var table = storageService.getTableById(this.data.tableId);
    if (!table) {
      this.setError('表格不存在', '该表格可能已被删除。');
      return;
    }
    var columns = table.columns || [];
    var formData = {};
    columns.forEach(function (col) {
      if (col.type === 'date') {
        var now = new Date();
        formData[col.key] = now.toISOString().slice(0, 10);
      } else {
        formData[col.key] = '';
      }
    });

    this.setData({
      tableName: table.name,
      columns: columns,
      formData: formData,
      table: table
    });
    wx.setNavigationBarTitle({ title: '填写「' + table.name + '」' });
  },

  setError: function (title, content) {
    this.setData({ errorTitle: title, errorContent: content });
  },

  onFieldInput: function (e) {
    var key = e.currentTarget.dataset.key;
    var val = e.detail.value;
    var formData = this.data.formData;
    formData[key] = val;
    this.setData({ formData: formData });
  },

  onTagChange: function (e) {
    var key = e.currentTarget.dataset.key;
    var idx = parseInt(e.detail.value);
    var col = this.getColumnByKey(key);
    if (col && col.options) {
      var formData = this.data.formData;
      formData[key] = col.options[idx];
      this.setData({ formData: formData });
    }
  },

  onDateChange: function (e) {
    var key = e.currentTarget.dataset.key;
    var formData = this.data.formData;
    formData[key] = e.detail.value;
    this.setData({ formData: formData });
  },

  getColumnByKey: function (key) {
    var cols = this.data.columns;
    for (var i = 0; i < cols.length; i++) {
      if (cols[i].key === key) return cols[i];
    }
    return null;
  },

  getTagIndex: function (col) {
    var formData = this.data.formData;
    var val = formData[col.key];
    if (col.options) {
      var idx = col.options.indexOf(val);
      return idx >= 0 ? idx : 0;
    }
    return 0;
  },

  onSubmit: function () {
    var that = this;
    var formData = this.data.formData;
    var columns = this.data.columns;

    // 验证必填项
    for (var i = 0; i < columns.length; i++) {
      if (columns[i].required && !formData[columns[i].key]) {
        wx.showToast({ title: '请填写「' + columns[i].label + '」', icon: 'none' });
        return;
      }
    }

    this.setData({ submitting: true });

    var newRecord = {
      _id: 'form_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      tableId: this.data.tableId,
      data: JSON.parse(JSON.stringify(formData)),
      media: [],
      isDeleted: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // 本地保存
    storageService.addRecordToCache(this.data.tableId, newRecord);
    syncService.addToQueue({ action: 'addRecord', tableId: this.data.tableId, localId: newRecord._id, payload: formData });

    this.setData({ submitting: false, submitted: true });
    wx.showToast({ title: '提交成功！', icon: 'success' });
  },

  onReset: function () {
    var formData = {};
    this.data.columns.forEach(function (col) {
      formData[col.key] = col.type === 'date' ? new Date().toISOString().slice(0, 10) : '';
    });
    this.setData({ formData: formData, submitted: false });
  }
});
