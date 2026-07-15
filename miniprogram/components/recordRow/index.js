var timeUtil = require('../../services/timeUtil');

Component({
  properties: {
    record: {
      type: Object,
      value: {}
    },
    columns: {
      type: Array,
      value: []
    }
  },
  methods: {
    onTap: function () {
      this.triggerEvent('tap', { record: this.properties.record });
    },
    onLongPress: function () {
      this.triggerEvent('longpress', { record: this.properties.record });
    },
    formatCell: function (value, col) {
      if (value === undefined || value === null) return '-';
      if (col.type === 'date') return timeUtil.formatDate(value);
      if (col.type === 'number' && col.unit) return value + ' ' + col.unit;
      return String(value);
    },
    isNumeric: function (col) {
      return col && col.type === 'number';
    }
  }
});
