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

    cloudService.createTable(tableData).then(function (result) {
      if (result.success !== false && result.data) {
        tableStore.removeTableLocally(localId);
        var t = result.data;
        t.syncStatus = 'synced';
        tableStore.addTableLocally(t);
      } else {
        syncService.addToQueue({ action: 'createTable', tableId: localId, payload: tableData });
      }
    }).catch(function () {
      syncService.addToQueue({ action: 'createTable', tableId: localId, payload: tableData });
    });

    wx.showToast({ title: '创建成功', icon: 'success' });
    setTimeout(function () { wx.navigateBack(); }, 1000);
  },

  onShareAppMessage: function () {
    return {
      title: 'Tabular 模板市场 — 12+ 场景模板，快速开始记录一切',
      path: '/pages/templateMarket/index',
      imageUrl: ''
    };
  }
});
