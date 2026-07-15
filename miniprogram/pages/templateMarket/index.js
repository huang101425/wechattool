var constants = require('../../constants/index');
var cloudService = require('../../services/cloudService');
var storageService = require('../../services/storageService');
var tableStore = require('../../store/tableStore');
var syncService = require('../../services/syncService');

Page({
  data: {
    templates: [],
    tags: [],
    activeTag: '全部',
    filteredTemplates: []
  },

  onLoad: function () {
    var templates = constants.TEMPLATE_LIST;
    var tags = constants.TEMPLATE_TAGS || ['全部'];

    this.setData({
      templates: templates,
      tags: tags,
      activeTag: '全部',
      filteredTemplates: templates
    });
  },

  onTagTap: function (e) {
    var tag = e.currentTarget.dataset.tag;
    var templates = this.data.templates;
    var filtered = tag === '全部' ? templates : templates.filter(function (t) {
      return t.tag === tag;
    });
    this.setData({ activeTag: tag, filteredTemplates: filtered });
  },

  onTemplateTap: function (e) {
    var key = e.currentTarget.dataset.key;
    var template = constants.TEMPLATES[key];
    if (!template) return;

    var that = this;
    wx.showModal({
      title: template.icon + ' ' + template.name,
      content: template.desc || '',
      editable: true,
      placeholderText: '请输入表格名称',
      confirmText: '使用模板',
      success: function (res) {
        if (res.confirm) {
          var name = (res.content && res.content.trim()) ? res.content.trim() : template.name;
          that.createFromTemplate(key, name);
        }
      }
    });
  },

  createFromTemplate: function (key, name) {
    wx.showLoading({ title: '创建中...' });
    var template = constants.TEMPLATES[key];
    var tableData = {
      name: name,
      template: key,
      icon: template.icon,
      columns: JSON.parse(JSON.stringify(template.columns))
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
    wx.showToast({ title: '创建成功', icon: 'success' });

    // 创建成功后跳转到详情页
    wx.navigateTo({
      url: '/pages/tableDetail/index?tableId=' + localId + '&tableName=' + encodeURIComponent(name),
      fail: function () { /* 跳转失败不回退 */ }
    });

    cloudService.createTable(tableData).then(function (result) {
      if (result.success !== false && result.data) {
        tableStore.removeTableLocally(localId);
        var t = result.data;
        t.syncStatus = 'synced';
        tableStore.addTableLocally(t);
        // 迁移本地记录到新的云端 tableId
        storageService.migrateRecordsCache(localId, t._id);
        // 更新已打开的 tableDetail 页面
        try {
          var pages = getCurrentPages();
          for (var i = 0; i < pages.length; i++) {
            var pg = pages[i];
            if (pg.route === 'pages/tableDetail/index' && pg.data && pg.data.tableId === localId) {
              pg.setData({ tableId: t._id, tableName: t.name });
              if (pg.loadData) pg.loadData();
              break;
            }
          }
        } catch (e) { /* ignore */ }
      } else {
        syncService.addToQueue({ action: 'createTable', tableId: localId, payload: tableData });
      }
    }).catch(function () {
      syncService.addToQueue({ action: 'createTable', tableId: localId, payload: tableData });
    });
  },

  onShareAppMessage: function () {
    return {
      title: 'Tabular 模板市场 — 12+ 场景模板，快速开始记录一切',
      path: '/pages/templateMarket/index',
      imageUrl: ''
    };
  }
});
