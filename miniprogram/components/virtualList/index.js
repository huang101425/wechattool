// 虚拟列表 — 按可视区域渲染，适配大数据量场景
// 每条记录预估高度 140rpx ≈ 70px

var ITEM_HEIGHT = 140;     // rpx
var BUFFER_COUNT = 6;      // 上下各多渲染 6 条

Component({
  properties: {
    records: { type: Array, value: [], observer: '_onRecordsChange' },
    itemHeight: { type: Number, value: 140 },
    columns: { type: Array, value: [] }
  },

  data: {
    visibleRecords: [],
    totalHeight: 0,
    offsetTop: 0,
    showSkeleton: false
  },

  lifetimes: {
    attached: function () {
      ITEM_HEIGHT = this.properties.itemHeight || 140;
    }
  },

  methods: {
    _onRecordsChange: function (newVal) {
      var rpxRatio = this._getRpxRatio();
      var itemPx = ITEM_HEIGHT * rpxRatio;
      var totalH = Math.max(newVal.length * itemPx, 100);
      this.setData({
        totalHeight: totalH,
        showSkeleton: false
      });
      this._renderVisible(0, newVal);
    },

    _getRpxRatio: function () {
      try {
        var info = wx.getSystemInfoSync();
        return info.screenWidth / 750;
      } catch (e) {
        return 0.5;
      }
    },

    onScroll: function (e) {
      if (!e.detail) return;
      var scrollTop = e.detail.scrollTop;
      this._renderVisible(scrollTop, this.properties.records);
    },

    _renderVisible: function (scrollTop, records) {
      if (!records || records.length === 0) {
        this.setData({ visibleRecords: [], offsetTop: 0 });
        return;
      }
      var rpxRatio = this._getRpxRatio();
      var itemPx = ITEM_HEIGHT * rpxRatio;

      var startIdx = Math.max(0, Math.floor(scrollTop / itemPx) - BUFFER_COUNT);
      var visibleCount = Math.ceil((this._viewportHeight || 600) / itemPx) + BUFFER_COUNT * 2;
      var endIdx = Math.min(records.length, startIdx + visibleCount);

      // 确保至少覆盖可视区域
      var viewEndIdx = Math.min(records.length, Math.floor((scrollTop + (this._viewportHeight || 600)) / itemPx) + BUFFER_COUNT);
      if (viewEndIdx > endIdx) endIdx = viewEndIdx;

      var visible = records.slice(startIdx, endIdx);
      var offsetTop = startIdx * itemPx;

      this.setData({
        visibleRecords: visible,
        offsetTop: offsetTop
      });
    },

    _checkViewport: function () {
      var that = this;
      var query = this.createSelectorQuery();
      query.select('.vl-container').boundingClientRect(function (rect) {
        if (rect && rect.height) {
          that._viewportHeight = rect.height;
          that._renderVisible(0, that.properties.records);
        }
      }).exec();
    },

    onReady: function () {
      this._checkViewport();
    },

    // ---------- 事件转发 ----------

    onRecordTapProxy: function (e) {
      var idx = e.currentTarget.dataset.index;
      var record = this.data.visibleRecords[idx];
      if (record) this.triggerEvent('recordtap', { record: record });
    },

    onRecordLongPressProxy: function (e) {
      var idx = e.currentTarget.dataset.index;
      var record = this.data.visibleRecords[idx];
      if (record) this.triggerEvent('recordlongpress', { record: record });
    }
  }
});
