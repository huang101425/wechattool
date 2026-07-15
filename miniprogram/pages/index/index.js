var constants = require('../../constants/index');
var cloudService = require('../../services/cloudService');
var syncService = require('../../services/syncService');
var tableStore = require('../../store/tableStore');
var syncStore = require('../../store/syncStore');
var storageService = require('../../services/storageService');

Page({
  data: {
    tables: [],
    loading: true,
    showTip: false,
    errorTitle: '',
    errorContent: '',
    syncStatus: 'synced',
    syncLabel: '已同步',
    showOnboard: false,
    stats: {
      totalRecords: 0,
      todayCount: 0,
      tableCount: 0,
      streakDays: 0,
      compareText: '',
      compareDirection: '',
      todayText: ''
    }
  },

  _unsubs: [],

  onLoad: function () {
    var that = this;
    this.checkEnv();
    // 首次加载：拉取云端数据
    tableStore.loadTables();

    this._unsubs.push(
      tableStore.subscribe(function (snapshot) {
        that.setData({
          tables: snapshot.tables,
          loading: snapshot.loading
        });
        that.calcStats();
      })
    );

    this._unsubs.push(
      syncStore.subscribe(function (snapshot) {
        var label = '已同步';
        if (snapshot.status === 'syncing') label = '同步中...';
        else if (snapshot.status === 'pending') label = '待同步';
        else if (snapshot.status === 'offline') label = '离线';
        that.setData({
          syncStatus: snapshot.status,
          syncLabel: label
        });
      })
    );
  },

  onShow: function () {
    // 只刷新本地缓存，不做云端拉取（避免覆盖本地新增）
    tableStore.refreshFromCache();
    syncStore.refresh();
    this.checkOnboard();
  },

  checkOnboard: function () {
    try {
      var completed = wx.getStorageSync(constants.STORAGE_KEYS.onboardCompleted);
      if (!completed) {
        var that = this;
        // 延迟显示，等页面渲染完成
        setTimeout(function () {
          that.setData({ showOnboard: true });
        }, 800);
      }
    } catch (e) { /* ignore */ }
  },

  onOnboardClose: function () {
    this.setData({ showOnboard: false });
  },

  onUnload: function () {
    for (var i = 0; i < this._unsubs.length; i++) {
      this._unsubs[i]();
    }
  },

  onPullDownRefresh: function () {
    syncService.syncNow().then(function () {
      tableStore.loadTables();
      wx.stopPullDownRefresh();
    }).catch(function () {
      tableStore.loadTables();
      wx.stopPullDownRefresh();
    });
  },

  calcStats: function () {
    var tables = tableStore.getState().tables;
    var totalRecords = 0;
    var today = new Date().toISOString().slice(0, 10);
    var todayCount = 0;
    var streakDays = 0;
    var yesterdayCount = 0;
    var yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    var yesterdayStr = yesterday.toISOString().slice(0, 10);

    var allDates = {}; // 用于计算连续打卡

    for (var i = 0; i < tables.length; i++) {
      totalRecords += (tables[i].recordCount || 0);

      // 计算今日/昨日新增（遍历每个表格的记录）
      try {
        var records = storageService.getRecordsCache(tables[i]._id) || [];
        for (var j = 0; j < records.length; j++) {
          var d = null;
          if (records[j].data) d = records[j].data.date || records[j].createdAt;
          else d = records[j].createdAt;
          if (d) {
            var ds = String(d).slice(0, 10);
            allDates[ds] = true;
            if (ds === today) todayCount++;
            if (ds === yesterdayStr) yesterdayCount++;
          }
        }
      } catch (e) { /* ignore */ }
    }

    // 连续打卡天数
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

    // 环比文本
    var compareText = '';
    var compareDirection = '';
    if (yesterdayCount > 0 && todayCount > 0) {
      var diff = todayCount - yesterdayCount;
      compareText = diff >= 0 ? ('↑' + diff) : ('↓' + Math.abs(diff));
      compareDirection = diff >= 0 ? 'up' : 'down';
    }

    // 今日文本
    var todayText = todayCount > 0 ? ('较昨日 ' + (yesterdayCount > 0 ? (todayCount > yesterdayCount ? '+' : '') + (todayCount - yesterdayCount) : '+0')) : '';

    this.setData({
      stats: {
        totalRecords: totalRecords,
        todayCount: todayCount || 0,
        tableCount: tables.length,
        streakDays: streakDays,
        compareText: compareText,
        compareDirection: compareDirection,
        todayText: todayText
      }
    });
  },

  checkEnv: function () {
    var app = getApp();
    if (!app.globalData || !app.globalData.env) {
      this.setData({
        showTip: true,
        errorTitle: '请配置云环境',
        errorContent: '请在 miniprogram/app.js 中的 globalData.env 填写您的云环境 ID，然后重新编译。'
      });
    }
  },

  // 云端同步后，实时更新已打开的 tableDetail 页面的 tableId
  updateTableDetailPage: function (oldId, newTable) {
    try {
      var pages = getCurrentPages();
      for (var i = 0; i < pages.length; i++) {
        var pg = pages[i];
        if (pg.route === 'pages/tableDetail/index' && pg.data && pg.data.tableId === oldId) {
          pg.setData({
            tableId: newTable._id,
            tableName: newTable.name
          });
          pg.loadData();
          break;
        }
      }
    } catch (e) { /* ignore */ }
  },

  onCreateTap: function () {
    // wx.showActionSheet 最多 6 项，取前 5 个常用模板 + "更多模板"
    var allTemplates = constants.TEMPLATE_LIST;
    var topTemplates = allTemplates.slice(0, 5);
    var names = topTemplates.map(function (t) { return t.icon + ' ' + t.name; });
    names.push('🏪 更多模板...');
    var that = this;
    wx.showActionSheet({
      itemList: names,
      success: function (res) {
        if (res.tapIndex === topTemplates.length) {
          that.onGoTemplateMarket();
          return;
        }
        var selected = topTemplates[res.tapIndex];
        that.promptTableName(selected);
      }
    });
  },

  promptTableName: function (template) {
    var that = this;
    wx.showModal({
      title: '新建表格',
      editable: true,
      placeholderText: '请输入表格名称',
      confirmText: '创建',
      success: function (res) {
        if (res.confirm && res.content && res.content.trim()) {
          that.createTable(template, res.content.trim());
        } else if (res.confirm) {
          that.createTable(template, template.name);
        }
      }
    });
  },

  createTable: function (template, name) {
    wx.showLoading({ title: '创建中...' });
    var templateDetail = constants.TEMPLATES[template.key];
    var tableData = {
      name: name,
      template: template.key,
      icon: template.icon,
      columns: JSON.parse(JSON.stringify(templateDetail.columns))
    };
    var localId = 'local_' + Date.now();
    var localTable = {
      _id: localId,
      name: tableData.name,
      template: tableData.template,
      icon: tableData.icon,
      columns: tableData.columns,
      viewMode: 'table',
      sortField: 'createdAt',
      sortOrder: 'desc',
      statsConfig: [],
      recordCount: 0,
      isDeleted: false,
      isArchived: false,
      syncStatus: 'offline',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    tableStore.addTableLocally(localTable);
    wx.hideLoading();

    // 创建成功后自动跳转到表格详情页
    wx.navigateTo({
      url: '/pages/tableDetail/index?tableId=' + localId + '&tableName=' + encodeURIComponent(name),
      fail: function () { /* 跳转失败不报错 */ }
    });

    var self = this;
    cloudService.createTable(tableData).then(function (result) {
      if (result.success !== false && result.data) {
        tableStore.removeTableLocally(localId);
        var t = result.data;
        t.syncStatus = 'synced';
        tableStore.addTableLocally(t);
        // 迁移本地记录到新的云端 tableId
        storageService.migrateRecordsCache(localId, t._id);
        // 如果 tableDetail 页面仍在栈中，实时更新其 tableId
        self.updateTableDetailPage(localId, t);
      } else {
        syncService.addToQueue({ action: 'createTable', tableId: localId, payload: tableData });
      }
    }).catch(function () {
      syncService.addToQueue({ action: 'createTable', tableId: localId, payload: tableData });
    });
  },

  onGoRecycle: function () {
    wx.navigateTo({ url: '/pages/recycleBin/index' });
  },

  onCardTap: function (e) {
    var table = e.detail.table;
    wx.navigateTo({
      url: '/pages/tableDetail/index?tableId=' + table._id + '&tableName=' + encodeURIComponent(table.name)
    });
  },

  onCardLongPress: function (e) {
    var table = e.detail.table;
    var that = this;
    wx.showActionSheet({
      itemList: ['编辑名称', '查看分析', '归档表格', '删除表格'],
      success: function (res) {
        if (res.tapIndex === 0) {
          that.editTableName(table);
        } else if (res.tapIndex === 1) {
          wx.navigateTo({
            url: '/pages/chart/index?tableId=' + table._id + '&tableName=' + encodeURIComponent(table.name)
          });
        } else if (res.tapIndex === 2) {
          that.archiveTable(table);
        } else if (res.tapIndex === 3) {
          that.confirmDeleteTable(table);
        }
      }
    });
  },

  editTableName: function (table) {
    wx.showModal({
      title: '编辑名称',
      editable: true,
      placeholderText: '请输入新名称',
      content: table.name,
      confirmText: '保存',
      success: function (res) {
        if (res.confirm && res.content && res.content.trim()) {
          var newName = res.content.trim();
          table.name = newName;
          table.updatedAt = new Date().toISOString();
          tableStore.updateTableLocally(table);
          cloudService.updateTable(table._id, { name: newName }).catch(function () {
            syncService.addToQueue({ action: 'updateTable', tableId: table._id, payload: { name: newName } });
          });
        }
      }
    });
  },

  archiveTable: function (table) {
    wx.showModal({
      title: '归档表格',
      content: '归档后「' + table.name + '」将移到归档页面，不会显示在首页。',
      confirmText: '归档',
      success: function (res) {
        if (res.confirm) {
          cloudService.archiveTable(table._id).then(function (result) {
            if (result.success !== false) {
              tableStore.removeTableLocally(table._id);
              wx.showToast({ title: '已归档', icon: 'success' });
            } else {
              wx.showToast({ title: '归档失败', icon: 'none' });
            }
          }).catch(function () {
            wx.showToast({ title: '网络错误', icon: 'none' });
          });
        }
      }
    });
  },

  onAIChat: function () {
    wx.navigateTo({ url: '/pages/aiChat/index' });
  },

  onGoTemplateMarket: function () {
    wx.navigateTo({ url: '/pages/templateMarket/index' });
  },

  confirmDeleteTable: function (table) {
    var that = this;
    wx.showModal({
      title: '删除表格',
      content: '确定要删除「' + table.name + '」吗？删除后可在回收站恢复。',
      confirmText: '删除',
      confirmColor: '#FF3B30',
      success: function (res) {
        if (res.confirm) {
          that.deleteTable(table);
        }
      }
    });
  },

  deleteTable: function (table) {
    tableStore.removeTableLocally(table._id);
    cloudService.deleteTable(table._id).catch(function () {
      syncService.addToQueue({ action: 'deleteTable', tableId: table._id, payload: {} });
    });
    wx.showToast({ title: '已删除', icon: 'success' });
  },

  onShareAppMessage: function () {
    return {
      title: 'Tabular — 万物皆可记的智能表格记录器',
      path: '/pages/index/index',
      imageUrl: ''
    };
  }
});
