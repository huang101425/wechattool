var storageService = require('../../services/storageService');
var syncStore = require('../../store/syncStore');
var userStore = require('../../store/userStore');
var badgeService = require('../../services/badgeService');

Page({
  data: {
    userInfo: {},
    stats: {
      tableCount: 0,
      recordCount: 0,
      streakDays: 0,
      totalAmount: 0
    },
    syncStatusText: '已同步',
    syncStatus: 'synced',
    deletedCount: 0,
    themeText: '跟随系统',
    fontSizeText: '中',
    defaultViewText: '表格视图',
    badges: [],
    goals: []
  },

  _unsubs: [],

  onLoad: function () {
    var that = this;

    // 订阅同步状态
    this._unsubs.push(
      syncStore.subscribe(function (snapshot) {
        var statusText = '已同步';
        if (snapshot.status === 'syncing') statusText = '同步中...';
        else if (snapshot.status === 'pending') statusText = '待同步';
        else if (snapshot.status === 'offline') statusText = '离线';
        that.setData({
          syncStatusText: statusText,
          syncStatus: snapshot.status
        });
      })
    );

    // 订阅用户设置
    this._unsubs.push(
      userStore.subscribe(function (snapshot) {
        var settings = snapshot.settings;
        var themeMap = { system: '跟随系统', light: '浅色', dark: '深色' };
        var fontSizeMap = { small: '小', medium: '中', large: '大' };
        var viewMap = { table: '表格视图', card: '卡片视图' };
        that.setData({
          themeText: themeMap[settings.theme] || '跟随系统',
          fontSizeText: fontSizeMap[settings.fontSize] || '中',
          defaultViewText: viewMap[settings.defaultView] || '表格视图'
        });
      })
    );
  },

  onShow: function () {
    this.loadUserInfo();
    this.loadStats();
    this.loadDeletedCount();
    syncStore.refresh();
  },

  onUnload: function () {
    for (var i = 0; i < this._unsubs.length; i++) {
      this._unsubs[i]();
    }
  },

  loadUserInfo: function () {
    var cached = storageService.getUserSettings();
    if (cached && cached.userInfo) {
      this.setData({ userInfo: cached.userInfo });
    }
  },

  loadStats: function () {
    var tables = storageService.getTablesCache();
    var activeTables = tables.filter(function (t) { return !t.isDeleted && !t.isArchived; });
    var totalRecords = 0;
    var streakDays = 0;
    var totalAmount = 0;

    // 计算连续打卡
    var allDates = {};

    activeTables.forEach(function (t) {
      totalRecords += (t.recordCount || 0);
      try {
        var records = storageService.getRecordsCache(t._id) || [];
        records.forEach(function (r) {
          var d = (r.data && r.data.date) ? String(r.data.date).slice(0, 10) : r.createdAt ? String(r.createdAt).slice(0, 10) : '';
          if (d) allDates[d] = true;
          // 计算金额累计
          var cols = t.columns || [];
          cols.forEach(function (col) {
            if (col.key === 'amount' && r.data && r.data[col.key]) {
              totalAmount += parseFloat(r.data[col.key]) || 0;
            }
          });
        });
      } catch (e) { /* ignore */ }
    });

    var checkDate = new Date();
    while (true) {
      var cd = checkDate.toISOString().slice(0, 10);
      if (allDates[cd]) {
        streakDays++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    var stats = {
      tableCount: activeTables.length,
      recordCount: totalRecords,
      streakDays: streakDays,
      totalAmount: Math.round(totalAmount * 100) / 100
    };

    this.setData({ stats: stats });

    // 加载徽章
    this.loadBadges(stats);
    this.loadGoals(tables);
  },

  loadBadges: function (stats) {
    var badges = badgeService.getAllBadgesWithStatus(stats);
    this.setData({ badges: badges });

    // 检测新解锁
    var newlyUnlocked = badgeService.checkAndUnlockBadges(stats);
    if (newlyUnlocked.length > 0) {
      wx.showToast({ title: '🏆 新成就解锁！', icon: 'none' });
    }
  },

  loadGoals: function (tables) {
    var goals = [];
    tables.forEach(function (t) {
      if (t.budget && t.budget.enabled) {
        var colKey = t.budget.columnKey || 'amount';
        var records = storageService.getRecordsCache(t._id) || [];
        var now = new Date();
        var monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        var current = 0;
        records.forEach(function (r) {
          var d = (r.data && r.data.date) ? String(r.data.date).slice(0, 10) : '';
          if (d >= monthStart.toISOString().slice(0, 10) && r.data && r.data[colKey]) {
            current += parseFloat(r.data[colKey]) || 0;
          }
        });
        goals.push({
          id: t._id + '_budget',
          label: t.name + ' 月度预算',
          current: Math.round(current * 100) / 100,
          target: t.budget.amount,
          unit: '元',
          type: 'budget'
        });
      }
    });
    this.setData({ goals: goals });
  },

  loadDeletedCount: function () {
    var tables = storageService.getTablesCache();
    var deletedCount = 0;
    tables.forEach(function (t) { if (t.isDeleted) deletedCount++; });
    this.setData({ deletedCount: deletedCount });
  },

  // 事件处理
  onNavigateToRecycleBin: function () {
    wx.navigateTo({ url: '/pages/recycleBin/index' });
  },

  onNavigateToArchived: function () {
    wx.switchTab({ url: '/pages/archive/index' });
  },

  onNavigateToSettings: function () {
    wx.navigateTo({ url: '/pages/settings/index' });
  },

  onClearCache: function () {
    var that = this;
    wx.showModal({
      title: '清除缓存',
      content: '将清除所有本地缓存的表格和数据记录（云端数据不受影响），确认继续？',
      confirmText: '确认清除',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          wx.clearStorageSync();
          wx.showToast({ title: '缓存已清除', icon: 'success' });
          that.loadStats();
        }
      }
    });
  }
});
