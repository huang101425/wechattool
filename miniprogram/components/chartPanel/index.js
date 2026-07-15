// ECharts 图表适配组件
// 依赖: echarts-for-weixin 小程序版
var storageService = require('../../services/storageService');
var timeUtil = require('../../services/timeUtil');

var CHART_TYPES = {
  line: '折线图',
  bar: '柱状图',
  pie: '饼图',
  heatmap: '热力图'
};

Component({
  properties: {
    tableId: {
      type: String,
      value: ''
    },
    // chart type: 'line' | 'bar' | 'pie' | 'heatmap'
    chartType: {
      type: String,
      value: 'line'
    },
    // 数值列 key
    valueKey: {
      type: String,
      value: ''
    },
    // 时间范围: '7d' | '30d' | 'month' | 'year'
    range: {
      type: String,
      value: '7d'
    },
    // 分类列 key（饼图/柱状图需要）
    categoryKey: {
      type: String,
      value: ''
    }
  },

  lifetimes: {
    attached: function () {
      this.loadChartData();
    }
  },

  observers: {
    'range,valueKey,categoryKey': function () {
      this.loadChartData();
    }
  },

  methods: {
    loadChartData: function () {
      var tableId = this.properties.tableId;
      if (!tableId) return;

      var records = storageService.getRecordsCache(tableId);
      if (!records || records.length === 0) {
        this.setData({ chartData: null, hasData: false });
        return;
      }

      var chartType = this.properties.chartType;
      var chartData = this.buildChartData(records, chartType);
      this.setData({ chartData: chartData, hasData: true });
    },

    buildChartData: function (records, chartType) {
      var that = this;
      var valueKey = this.properties.valueKey;
      var categoryKey = this.properties.categoryKey;

      if (chartType === 'pie') {
        return this.buildPieData(records, valueKey, categoryKey);
      } else if (chartType === 'line' || chartType === 'bar') {
        return this.buildTimeSeriesData(records, valueKey, chartType);
      } else if (chartType === 'heatmap') {
        return this.buildHeatmapData(records, valueKey);
      }
      return null;
    },

    // 饼图：按 categoryKey 分组，sum(valueKey)
    buildPieData: function (records, valueKey, categoryKey) {
      var map = {};
      records.forEach(function (r) {
        if (!r.data) return;
        var cat = r.data[categoryKey] || '未分类';
        var val = parseFloat(r.data[valueKey]) || 0;
        map[cat] = (map[cat] || 0) + val;
      });

      var data = [];
      Object.keys(map).forEach(function (k) {
        data.push({ name: k, value: Math.round(map[k] * 100) / 100 });
      });

      return {
        type: 'pie',
        series: [{ data: data }],
        legend: data.map(function (d) { return d.name; })
      };
    },

    // 折线图/柱状图：按日/周/月分组，sum(valueKey)
    buildTimeSeriesData: function (records, valueKey, chartType) {
      var range = this.properties.range;
      var dateMap = {};
      var now = new Date();
      var rangeDays = range === '7d' ? 7 : (range === '30d' ? 30 : (range === 'year' ? 365 : 30));

      // 初始化日期范围
      for (var d = rangeDays - 1; d >= 0; d--) {
        var date = new Date(now);
        date.setDate(date.getDate() - d);
        var key = date.toISOString().slice(0, 10);
        dateMap[key] = 0;
      }

      // 累加数值
      records.forEach(function (r) {
        if (!r.data) return;
        var dateStr = extractDate(r);
        if (dateStr && dateMap.hasOwnProperty(dateStr)) {
          dateMap[dateStr] += (parseFloat(r.data[valueKey]) || 0);
        }
      });

      var categories = [];
      var values = [];
      Object.keys(dateMap).sort().forEach(function (k) {
        categories.push(k.slice(5)); // MM-DD
        values.push(Math.round(dateMap[k] * 100) / 100);
      });

      return {
        type: chartType,
        categories: categories,
        series: [{ data: values, type: chartType, smooth: chartType === 'line' }]
      };
    },

    // 热力图：每月/每日 数值热力
    buildHeatmapData: function (records, valueKey) {
      var dateMap = {};
      records.forEach(function (r) {
        if (!r.data) return;
        var dateStr = extractDate(r);
        if (dateStr) {
          dateMap[dateStr] = (dateMap[dateStr] || 0) + (parseFloat(r.data[valueKey]) || 0);
        }
      });

      var data = [];
      var maxVal = 0;
      Object.keys(dateMap).forEach(function (k) {
        if (dateMap[k] > maxVal) maxVal = dateMap[k];
        data.push({ date: k, value: Math.round(dateMap[k] * 100) / 100 });
      });

      data.sort(function (a, b) { return a.date.localeCompare(b.date); });

      return {
        type: 'heatmap',
        data: data,
        maxValue: maxVal,
        minValue: 0
      };
    },

    // 获取图表配置（供页面层传递给 ec-canvas）
    getOption: function () {
      return this.data.chartData;
    }
  }
});

// 从记录中提取日期
function extractDate(record) {
  if (!record || !record.data) return null;
  var d = record.data.date || record.createdAt;
  if (!d) return null;
  return String(d).slice(0, 10);
}
