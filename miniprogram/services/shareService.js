// 分享服务 — 表格分享链接、分享卡片生成

var constants = require('../constants/index');
var timeUtil = require('./timeUtil');

/**
 * 生成表格分享卡片数据
 * @param {Object} table - 表格对象
 * @param {Array} records - 记录数组（可选，用于摘要）
 */
function generateShareCard(table, records) {
  var template = constants.TEMPLATES[table.template] || {};
  var card = {
    title: table.name,
    icon: table.icon || '📋',
    recordCount: table.recordCount || (records ? records.length : 0),
    summary: ''
  };

  if (records && records.length > 0 && table.columns) {
    var numCols = table.columns.filter(function (c) { return c.type === 'number'; });
    if (numCols.length > 0) {
      var col = numCols[0];
      var total = 0;
      for (var i = 0; i < records.length; i++) {
        if (records[i].data && records[i].data[col.key]) {
          total += parseFloat(records[i].data[col.key]) || 0;
        }
      }
      card.summary = '本月' + col.label + ' ' + (Math.round(total * 100) / 100) + (col.unit || '');
    }
  }

  // 颜色
  var colors = {
    bookkeeping: '#FF6B4A',
    health: '#34C759',
    study: '#4F8CFF',
    inventory: '#FF9500',
    blank: '#8E8E93'
  };
  card.color = colors[table.template] || '#4F8CFF';

  return card;
}

/**
 * 生成分享参数
 */
function getShareParams(table) {
  var title = table.name + ' - Tabular 表格记录器';
  var path = '/pages/shareView/index?tableId=' + table._id;
  return {
    title: title,
    path: path,
    imageUrl: '' // 使用小程序默认截图
  };
}

/**
 * 生成表单视图的分享参数
 */
function getFormShareParams(table) {
  var title = '请填写「' + table.name + '」';
  var path = '/pages/formView/index?tableId=' + table._id;
  return {
    title: title,
    path: path
  };
}

module.exports = {
  generateShareCard: generateShareCard,
  getShareParams: getShareParams,
  getFormShareParams: getFormShareParams
};
