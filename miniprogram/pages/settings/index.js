var storageService = require('../../services/storageService');
var cloudService = require('../../services/cloudService');
var userStore = require('../../store/userStore');

Page({
  data: {
    themeModeText: '跟随系统',
    themeMode: 'system',
    fontSizeText: '标准',
    defaultViewText: '表格'
  },

  onShow: function () {
    var settings = storageService.getUserSettings() || {};
    var themeMap = { system: '跟随系统', light: '浅色', dark: '深色' };
    var fontSizeMap = { small: '小', medium: '中', large: '大' };
    var viewMap = { table: '表格', card: '卡片' };

    this.setData({
      themeModeText: themeMap[settings.theme || 'system'] || '跟随系统',
      themeMode: settings.theme || 'system',
      fontSizeText: fontSizeMap[settings.fontSize || 'medium'] || '中',
      defaultViewText: viewMap[settings.defaultView || 'table'] || '表格'
    });
    this.applyTheme(settings.theme || 'system');
  },

  // --- 主题 ---
  onToggleTheme: function () {
    var themes = ['system', 'light', 'dark'];
    var themeNames = ['跟随系统', '浅色', '深色'];
    var that = this;

    wx.showActionSheet({
      itemList: themeNames,
      success: function (res) {
        var selected = themes[res.tapIndex];
        userStore.setTheme(selected);
        that.setData({ themeModeText: themeNames[res.tapIndex], themeMode: selected });
        that.applyTheme(selected);
      }
    });
  },

  /**
   * 即时应用主题到当前页及其他 TabBar 页
   */
  applyTheme: function (mode) {
    try {
      var pages = getCurrentPages();
      for (var i = 0; i < pages.length; i++) {
        var pg = pages[i];
        pg.setData({ themeMode: mode });
      }
    } catch (e) {
      console.error('[Settings] applyTheme failed:', e);
    }
  },

  // --- 字号 ---
  onChangeFontSize: function () {
    var sizes = ['small', 'medium', 'large'];
    var sizeNames = ['小', '中', '大'];
    var that = this;

    wx.showActionSheet({
      itemList: sizeNames,
      success: function (res) {
        var selected = sizes[res.tapIndex];
        userStore.setFontSize(selected);
        that.setData({ fontSizeText: sizeNames[res.tapIndex] });

        // 即时应用字号
        try {
          var pages = getCurrentPages();
          for (var j = 0; j < pages.length; j++) {
            pages[j].setData({ fontSizeMode: selected });
          }
        } catch (e) {}
        wx.showToast({ title: '已设置', icon: 'success' });
      }
    });
  },

  // --- 默认视图 ---
  onChangeDefaultView: function () {
    var views = ['table', 'card'];
    var viewNames = ['表格', '卡片'];
    var that = this;

    wx.showActionSheet({
      itemList: viewNames,
      success: function (res) {
        var selected = views[res.tapIndex];
        userStore.setDefaultView(selected);
        that.setData({ defaultViewText: viewNames[res.tapIndex] });
        wx.showToast({ title: '已设置', icon: 'success' });
      }
    });
  },

  // --- 数据管理 ---
  onExportAll: function () {
    wx.showToast({ title: '导出功能开发中', icon: 'none' });
  },

  onClearCache: function () {
    var that = this;
    wx.showModal({
      title: '清除缓存',
      content: '将清除所有本地缓存数据（云端数据不受影响）。下次打开将从云端重新同步。',
      confirmText: '确定清除',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          try {
            wx.clearStorageSync();
            wx.showToast({ title: '缓存已清除', icon: 'success' });
          } catch (e) {
            wx.showToast({ title: '清除失败', icon: 'none' });
          }
        }
      }
    });
  },

  onPurgeExpired: function () {
    var that = this;
    wx.showModal({
      title: '清理过期数据',
      content: '将永久删除回收站中超过 30 天的数据，此操作不可恢复。',
      confirmText: '开始清理',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          wx.showLoading({ title: '清理中...' });
          cloudService.purgeExpiredRecords().then(function (result) {
            wx.hideLoading();
            if (result.success !== false) {
              var d = result.data || {};
              wx.showToast({ title: '已清理 ' + ((d.purgedRecords || 0) + (d.purgedTables || 0)) + ' 条', icon: 'success' });
            } else {
              wx.showToast({ title: '清理失败', icon: 'none' });
            }
          }).catch(function () {
            wx.hideLoading();
            wx.showToast({ title: '网络错误', icon: 'none' });
          });
        }
      }
    });
  },

  // --- 关于 ---
  onAbout: function () {
    wx.showModal({
      title: '关于 Tabular',
      content: 'Tabular 是一款"万物皆可记"的智能结构化记录小程序。\n\n支持自定义表格、离线操作、云端同步、CSV 导入导出等功能。\n\n版本：v1.0.0',
      showCancel: false,
      confirmText: '知道了'
    });
  }
});
