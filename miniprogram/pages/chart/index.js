var storageService = require('../../services/storageService');

Page({
  data: {
    tableId: '',
    tableName: '',
    columns: [],
    records: [],
    loading: true,
    activeRange: '7d',
    ranges: ['7d', '30d', 'month', 'year'],
    valueKey: '',
    categoryKey: '',
    showTypeSelect: false
  },

  onLoad: function (options) {
    var tableId = options.tableId || '';
    var tableName = decodeURIComponent(options.tableName || '图表分析');
    this.setData({ tableId: tableId, tableName: tableName });
    wx.setNavigationBarTitle({ title: tableName + ' · 分析' });
    this.loadData();
  },

  loadData: function () {
    var tableId = this.data.tableId;
    var table = storageService.getTableById(tableId);
    if (!table) {
      wx.showToast({ title: '表格不存在', icon: 'none' });
      return;
    }

    var columns = table.columns || [];
    var records = storageService.getRecordsCache(tableId) || [];

    // 自动检测数值列和标签列
    var valueKey = '';
    var categoryKey = '';
    for (var i = 0; i < columns.length; i++) {
      if (!valueKey && columns[i].type === 'number') valueKey = columns[i].key;
      if (!categoryKey && columns[i].type === 'tag') categoryKey = columns[i].key;
    }

    this.setData({
      tableName: table.name,
      columns: columns,
      records: records,
      loading: false,
      valueKey: valueKey,
      categoryKey: categoryKey
    });
  },

  onRangeTap: function (e) {
    var range = e.currentTarget.dataset.range;
    this.setData({ activeRange: range });
  },

  onExportImage: function () {
    wx.showToast({ title: '保存图片功能开发中', icon: 'none' });
  }
});
