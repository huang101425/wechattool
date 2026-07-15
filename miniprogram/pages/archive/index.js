var cloudService = require('../../services/cloudService');
var storageService = require('../../services/storageService');

Page({
  data: {
    tables: [],
    loading: true
  },

  onShow: function () {
    this.loadArchived();
  },

  onPullDownRefresh: function () {
    var that = this;
    this.loadArchived().then(function () {
      wx.stopPullDownRefresh();
    });
  },

  loadArchived: function () {
    var that = this;
    this.setData({ loading: true });

    return cloudService.getArchivedTables().then(function (result) {
      if (result.success !== false && result.data) {
        // 格式化日期
        var tables = result.data.map(function (t) {
          if (t.updatedAt) {
            t.updatedAt = t.updatedAt.substring(0, 10);
          }
          return t;
        });
        that.setData({ tables: tables, loading: false });
      } else {
        that.setData({ loading: false });
      }
    }).catch(function () {
      that.setData({ loading: false });
    });
  },

  onUnarchive: function (e) {
    var tableId = e.currentTarget.dataset.id;
    var tableName = e.currentTarget.dataset.name;
    var that = this;

    wx.showModal({
      title: '取消归档',
      content: '确定将「' + tableName + '」移回首页吗？',
      success: function (res) {
        if (res.confirm) {
          cloudService.unarchiveTable(tableId).then(function (result) {
            if (result.success !== false) {
              wx.showToast({ title: '已取消归档', icon: 'success' });
              that.loadArchived();
            } else {
              wx.showToast({ title: '操作失败', icon: 'none' });
            }
          }).catch(function () {
            wx.showToast({ title: '网络错误', icon: 'none' });
          });
        }
      }
    });
  },

  onDelete: function (e) {
    var tableId = e.currentTarget.dataset.id;
    var tableName = e.currentTarget.dataset.name;
    var that = this;

    wx.showModal({
      title: '删除表格',
      content: '确定要永久删除「' + tableName + '」吗？删除后无法恢复。',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          cloudService.purgeTable(tableId).then(function (result) {
            if (result.success !== false) {
              wx.showToast({ title: '已删除', icon: 'success' });
              that.loadArchived();
            } else {
              wx.showToast({ title: '操作失败', icon: 'none' });
            }
          }).catch(function () {
            wx.showToast({ title: '网络错误', icon: 'none' });
          });
        }
      }
    });
  }
});
