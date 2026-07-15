var storageService = require('../../services/storageService');
var cloudService = require('../../services/cloudService');
var timeUtil = require('../../services/timeUtil');

/**
 * 预计算 deletedDays，避免 WXML 中直接调用方法
 */
function attachDeletedDays(items, dateField) {
  dateField = dateField || 'updatedAt';
  var now = Date.now();
  return items.map(function (item) {
    var deletedAt = item[dateField];
    var days = '';
    if (deletedAt) {
      var deleted = new Date(deletedAt).getTime();
      var diffDays = Math.floor((now - deleted) / 86400000);
      var remaining = 30 - diffDays;
      days = remaining > 0 ? '剩余 ' + remaining + ' 天' : '即将清理';
    }
    item._deletedDays = days;
    item._formattedDate = timeUtil.formatDate(item.createdAt);
    return item;
  });
}

Page({
  data: {
    deletedTables: [],
    currentTableId: '',
    currentTableName: '',
    deletedRecords: [],
    viewMode: 'tables',  // 'tables' | 'records'
    showTip: false,
    errorTitle: '',
    errorContent: ''
  },

  onShow: function () {
    this.loadDeletedTables();
  },

  loadDeletedTables: function () {
    var that = this;
    cloudService.getDeletedTables().then(function (result) {
      if (result.success !== false && result.data) {
        that.setData({ deletedTables: attachDeletedDays(result.data), viewMode: 'tables', deletedRecords: [] });
      }
    }).catch(function () {});

    // 也检查本地缓存中的已删除表格
    var localTables = storageService.getTablesCache();
    var deleted = [];
    localTables.forEach(function (t) { if (t.isDeleted) deleted.push(t); });
    if (deleted.length > 0) {
      this.setData({ deletedTables: attachDeletedDays(deleted), viewMode: 'tables', deletedRecords: [] });
    }
  },

  // --- 表格操作 ---

  onViewRecords: function (e) {
    var table = e.currentTarget.dataset.table;
    var that = this;
    this.setData({ currentTableId: table._id, currentTableName: table.name });

    cloudService.getDeletedRecords(table._id).then(function (result) {
      if (result.success !== false && result.data) {
        that.setData({ deletedRecords: attachDeletedDays(result.data, 'deletedAt'), viewMode: 'records' });
      } else {
        that.setData({ deletedRecords: [], viewMode: 'records' });
      }
    }).catch(function () {
      that.setData({ deletedRecords: [], viewMode: 'records' });
    });
  },

  onBackToList: function () {
    this.setData({ viewMode: 'tables', deletedRecords: [], currentTableId: '' });
  },

  onRestoreTable: function (e) {
    var table = e.currentTarget.dataset.table;
    var that = this;
    wx.showModal({
      title: '恢复表格',
      content: '恢复「' + table.name + '」及其所有记录？',
      confirmText: '恢复',
      confirmColor: '#4F8CFF',
      success: function (res) {
        if (res.confirm) {
          cloudService.restoreTable(table._id).then(function (r) {
            if (r.success !== false) {
              wx.showToast({ title: '已恢复', icon: 'success' });
              that.loadDeletedTables();
            } else {
              wx.showToast({ title: '恢复失败', icon: 'none' });
            }
          });
        }
      }
    });
  },

  onPurgeTable: function (e) {
    var table = e.currentTarget.dataset.table;
    var that = this;
    wx.showModal({
      title: '永久删除',
      content: '永久删除「' + table.name + '」？此操作不可恢复！',
      confirmText: '删除',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          cloudService.purgeTable(table._id).then(function () {
            wx.showToast({ title: '已永久删除', icon: 'success' });
            that.loadDeletedTables();
          }).catch(function () {
            wx.showToast({ title: '操作失败', icon: 'none' });
          });
        }
      }
    });
  },

  // --- 记录操作 ---

  onRestoreRecord: function (e) {
    var record = e.currentTarget.dataset.record;
    var tableId = this.data.currentTableId;
    var that = this;
    cloudService.restoreRecord(tableId, record._id).then(function (r) {
      if (r.success !== false) {
        wx.showToast({ title: '已恢复', icon: 'success' });
        var records = that.data.deletedRecords.filter(function (item) { return item._id !== record._id; });
        that.setData({ deletedRecords: records });
      } else {
        wx.showToast({ title: '恢复失败', icon: 'none' });
      }
    });
  },

  onPurgeRecord: function (e) {
    var record = e.currentTarget.dataset.record;
    var that = this;
    wx.showModal({
      title: '永久删除',
      content: '此记录将无法恢复',
      confirmText: '删除',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          cloudService.purgeRecord(record._id).then(function () {
            wx.showToast({ title: '已永久删除', icon: 'success' });
            var records = that.data.deletedRecords.filter(function (item) { return item._id !== record._id; });
            that.setData({ deletedRecords: records });
          }).catch(function () {
            wx.showToast({ title: '操作失败', icon: 'none' });
          });
        }
      }
    });
  }
});
