Component({
  properties: {
    records: {
      type: Array,
      value: []
    },
    columns: {
      type: Array,
      value: []
    }
  },
  data: {
    statsText: '',
    visible: false
  },
  observers: {
    'records, columns': function (records, columns) {
      this.computeStats(records, columns);
    }
  },
  methods: {
    computeStats: function (records, columns) {
      if (!records || !records.length || !columns || !columns.length) {
        this.setData({ statsText: '', visible: false });
        return;
      }

      var numColumns = columns.filter(function (c) { return c.type === 'number'; });
      var parts = [];
      parts.push('共 ' + records.length + ' 条');

      numColumns.forEach(function (col) {
        var values = [];
        records.forEach(function (r) {
          var v = r.data && r.data[col.key];
          if (v !== undefined && v !== null && v !== '') {
            var n = parseFloat(v);
            if (!isNaN(n)) values.push(n);
          }
        });

        if (values.length > 0) {
          var sum = 0;
          values.forEach(function (v) { sum += v; });
          var avg = sum / values.length;
          var unit = col.unit || '';
          parts.push(col.label + ' ∑ ' + (Math.round(sum * 100) / 100) + unit);
          parts.push(col.label + ' avg ' + (Math.round(avg * 100) / 100) + unit);
        }
      });

      this.setData({ statsText: parts.join('  |  '), visible: true });
    }
  }
});
