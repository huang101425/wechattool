Component({
  properties: {
    groupKey: {
      type: String,
      value: ''
    },
    groupLabel: {
      type: String,
      value: ''
    },
    records: {
      type: Array,
      value: []
    },
    columns: {
      type: Array,
      value: []
    },
    collapsed: {
      type: Boolean,
      value: false
    }
  },
  data: {
    isCollapsed: false
  },
  observers: {
    'collapsed': function (val) {
      this.setData({ isCollapsed: val });
    }
  },
  lifetimes: {
    attached: function () {
      this.setData({ isCollapsed: this.properties.collapsed });
    }
  },
  methods: {
    toggleCollapse: function () {
      this.setData({ isCollapsed: !this.data.isCollapsed });
    },
    onRecordTap: function (e) {
      this.triggerEvent('recordtap', e.detail);
    },
    onRecordLongPress: function (e) {
      this.triggerEvent('recordlongpress', e.detail);
    }
  }
});
