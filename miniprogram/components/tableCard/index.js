var timeUtil = require('../../services/timeUtil');
var storageService = require('../../services/storageService');

var templateConfig = {
  bookkeeping: { label: '记账', gradient: ['#FF6B4A', '#FF8E6A'] },
  health: { label: '健康', gradient: ['#34C759', '#5DDD7E'] },
  study: { label: '学习', gradient: ['#4F8CFF', '#79A6FF'] },
  inventory: { label: '库存', gradient: ['#FF9500', '#FFB84D'] },
  blank: { label: '自定义', gradient: ['#8E8E93', '#B0B0B8'] }
};

Component({
  properties: {
    table: {
      type: Object,
      value: {}
    }
  },
  data: {
    templateLabel: '自定义',
    summary: '',
    todayCount: 0,
    syncLabel: ''
  },
  observers: {
    'table': function (table) {
      if (!table) return;
      var tpl = table.template || 'blank';
      var config = templateConfig[tpl] || templateConfig['blank'];
      this.setData({ templateLabel: config.label });
      this.calcSummary(table);
    }
  },
  methods: {
    onTap: function () {
      this.triggerEvent('tap', { table: this.properties.table });
    },
    onLongPress: function () {
      this.triggerEvent('longpress', { table: this.properties.table });
    },
    formatTime: function (dateStr) {
      return timeUtil.formatRelative(dateStr);
    },

    calcSummary: function (table) {
      if (!table || !table._id) return;

      // 计算今日新增
      var records = storageService.getRecordsCache(table._id) || [];
      var today = new Date().toISOString().slice(0, 10);
      var todayCount = 0;
      var sumValue = 0;
      var numKey = null;

      var cols = table.columns || [];
      // 找到第一个数值列
      for (var i = 0; i < cols.length; i++) {
        if (cols[i].type === 'number') { numKey = cols[i].key; break; }
      }

      records.forEach(function (r) {
        if (!r.data) return;
        var d = r.data.date || r.createdAt;
        if (d && String(d).slice(0, 10) === today) todayCount++;
        if (numKey) {
          sumValue += (parseFloat(r.data[numKey]) || 0);
        }
      });

      var summary = '';
      if (numKey && sumValue > 0) {
        var unit = '';
        for (var j = 0; j < cols.length; j++) {
          if (cols[j].key === numKey && cols[j].unit) { unit = ' ' + cols[j].unit; break; }
        }
        summary = '合计 ' + (Math.round(sumValue * 100) / 100) + unit;
      }

      this.setData({
        todayCount: todayCount,
        summary: summary
      });
    }
  }
});
