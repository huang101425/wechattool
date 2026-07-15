var storageService = require('../../services/storageService');
var cloudService = require('../../services/cloudService');
var userStore = require('../../store/userStore');

Page({
  data: {
    themeModeText: '跟随系统',
    themeMode: 'system',
    fontSizeText: '标准',
    fontSizeMode: 'medium',
    defaultViewText: '表格',
    cacheInfo: '',
    expiredInfo: '',
    isSystemDark: false
  },

  onShow: function () {
    var settings = storageService.getUserSettings() || {};
    var themeMap = { system: '跟随系统', light: '浅色', dark: '深色' };
    var fontSizeMap = { small: '小', medium: '中', large: '大' };
    var viewMap = { table: '表格', card: '卡片' };

    var theme = settings.theme || 'system';
    var fontSize = settings.fontSize || 'medium';

    // 检测系统是否为深色
    var sysDark = false;
    try {
      var sysInfo = wx.getSystemInfoSync();
      sysDark = sysInfo.theme === 'dark';
    } catch (e) {}

    this.setData({
      themeModeText: themeMap[theme] || '跟随系统',
      themeMode: theme,
      fontSizeText: fontSizeMap[fontSize] || '中',
      fontSizeMode: fontSize,
      defaultViewText: viewMap[settings.defaultView || 'table'] || '表格',
      isSystemDark: sysDark
    });

    // 刷新缓存统计数据
    this.refreshStorageInfo();
    this.applyTheme(theme);
  },

  // 刷新存储统计信息
  refreshStorageInfo: function () {
    try {
      var fs = wx.getStorageInfoSync ? wx.getStorageInfoSync() : null;
      var cacheSize = fs ? (fs.currentSize || 0) : 0;

      if (cacheSize > 0) {
        var sizeText = cacheSize < 1024 ? cacheSize + 'KB' : (cacheSize / 1024).toFixed(1) + 'MB';
        this.setData({ cacheInfo: sizeText });
      } else {
        this.setData({ cacheInfo: '' });
      }

      // 过期数据统计
      var expired = storageService.getExpiredCount ? storageService.getExpiredCount() : 0;
      this.setData({ expiredInfo: expired > 0 ? expired + ' 条' : '' });
    } catch (e) {}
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
   * 即时应用主题到当前页及其他页面
   */
  applyTheme: function (mode) {
    try {
      var actualMode = mode;
      if (mode === 'system') {
        var sysInfo = wx.getSystemInfoSync();
        actualMode = sysInfo.theme === 'dark' ? 'dark' : 'light';
      }
      // 更新自身
      this.setData({ themeMode: mode, isSystemDark: actualMode === 'dark' });

      var pages = getCurrentPages();
      for (var i = 0; i < pages.length; i++) {
        var pg = pages[i];
        if (pg !== this) {
          pg.setData({ themeMode: mode });
        }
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
    wx.showLoading({ title: '导出中...' });

    try {
      var tables = storageService.getTablesCache() || [];
      var exportData = { version: '1.0.0', exportTime: new Date().toISOString(), tables: [] };
      var count = 0;

      for (var i = 0; i < tables.length; i++) {
        var t = tables[i];
        if (t.status === 'active' || !t.status) {
          var records = storageService.getRecordsCache(t._id) || [];
          count += records.length;
          exportData.tables.push({
            name: t.name,
            columns: t.columns || [],
            records: records,
            recordCount: records.length
          });
        }
      }

      var fs = wx.getFileSystemManager();
      var filePath = wx.env.USER_DATA_PATH + '/tabular_backup_' + Date.now() + '.json';

      fs.writeFile({
        filePath: filePath,
        data: JSON.stringify(exportData, null, 2),
        encoding: 'utf8',
        success: function () {
          wx.hideLoading();
          wx.showModal({
            title: '导出成功',
            content: '共导出 ' + exportData.tables.length + ' 个表格，' + count + ' 条记录。\n是否打开查看？',
            confirmText: '查看',
            success: function (res) {
              if (res.confirm) {
                wx.openDocument({
                  filePath: filePath,
                  showMenu: true,
                  fileType: 'txt',
                  fail: function () {
                    wx.showToast({ title: '无法打开文件', icon: 'none' });
                  }
                });
              }
            }
          });
        },
        fail: function (err) {
          wx.hideLoading();
          console.error('[Export] writeFile failed:', err);
          wx.showToast({ title: '导出失败，请重试', icon: 'none' });
        }
      });
    } catch (e) {
      wx.hideLoading();
      console.error('[Export] failed:', e);
      wx.showToast({ title: '导出失败', icon: 'none' });
    }
  },

  onClearCache: function () {
    var that = this;
    wx.showModal({
      title: '清除缓存',
      content: '将清除所有本地表格和记录缓存（云端数据不受影响）。用户设置将被保留。下次打开将从云端重新同步。',
      confirmText: '确定清除',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          try {
            // 保留用户设置和同步队列
            var settings = storageService.getUserSettings();
            var syncQueue = storageService.getSyncQueue();
            var lastSyncTime = storageService.getLastSyncTime();

            wx.clearStorageSync();

            // 恢复设置和同步数据
            storageService.setUserSettings(settings);
            if (syncQueue && syncQueue.length > 0) {
              storageService.setSyncQueue(syncQueue);
            }
            if (lastSyncTime) {
              storageService.setLastSyncTime(lastSyncTime);
            }

            that.refreshStorageInfo();
            wx.showToast({ title: '缓存已清除', icon: 'success' });
          } catch (e) {
            wx.showToast({ title: '清除失败', icon: 'none' });
          }
        }
      }
    });
  },

  onPurgeExpired: function () {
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

  // --- 其他 ---
  onFeedback: function () {
    wx.showModal({
      title: '用户反馈',
      content: '如有问题或建议，欢迎通过以下方式联系：\n\n📧 邮箱：tabular@example.com\n\n或在小程序中提交反馈表单。',
      confirmText: '复制邮箱',
      cancelText: '关闭',
      success: function (res) {
        if (res.confirm) {
          wx.setClipboardData({
            data: 'tabular@example.com',
            success: function () {
              wx.showToast({ title: '已复制', icon: 'success' });
            }
          });
        }
      }
    });
  },

  onPrivacy: function () {
    wx.showModal({
      title: '隐私政策',
      content: 'Tabular 尊重并保护您的个人隐私。\n\n• 您的数据默认存储在云端，仅您本人可访问。\n• 我们不会将您的数据分享给任何第三方。\n• 您可以在设置中随时清除本地数据。\n• 云端数据将在您主动删除后不可恢复。\n\n如您有任何隐私相关疑问，请联系我们。',
      showCancel: false,
      confirmText: '我知道了'
    });
  },

  onAgreement: function () {
    wx.showModal({
      title: '用户协议',
      content: '1. 服务说明：Tabular 是一款个人数据记录工具，请勿用于存储非法或敏感数据。\n\n2. 用户行为：您自行对录入的数据负责，不得利用本工具进行违法违规活动。\n\n3. 免责声明：我们尽力保障数据安全，但不对因不可抗力导致的数据丢失承担责任。\n\n4. 服务变更：我们保留随时修改或终止服务的权利。',
      showCancel: false,
      confirmText: '我知道了'
    });
  },

  onCheckUpdate: function () {
    var updateManager = wx.getUpdateManager();

    updateManager.onCheckForUpdate(function (res) {
      if (res.hasUpdate) {
        wx.showModal({
          title: '发现新版本',
          content: '新版本已就绪，是否立即重启更新？',
          confirmText: '更新',
          cancelText: '稍后',
          success: function (modalRes) {
            if (modalRes.confirm) {
              updateManager.applyUpdate();
            }
          }
        });
      } else {
        wx.showToast({ title: '已是最新版本 v1.0.0', icon: 'success', duration: 2000 });
      }
    });

    updateManager.onUpdateFailed(function () {
      wx.showToast({ title: '更新失败，请稍后重试', icon: 'none' });
    });
  },

  // --- 关于 ---
  onAbout: function () {
    wx.showModal({
      title: '关于 Tabular',
      content: 'Tabular 是一款"万物皆可记"的智能结构化记录小程序。\n\n支持自定义表格、离线操作、云端同步、CSV 导入导出、AI 分析等功能。\n\n版本：v1.0.0',
      showCancel: false,
      confirmText: '知道了'
    });
  }
});
