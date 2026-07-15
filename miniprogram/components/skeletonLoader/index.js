Component({
  properties: {
    // 骨架类型: 'card' | 'list' | 'detail'
    type: {
      type: String,
      value: 'card'
    },
    // 骨架数量
    count: {
      type: Number,
      value: 4
    }
  },
  data: {
    items: []
  },
  lifetimes: {
    attached: function () {
      var items = [];
      for (var i = 0; i < this.properties.count; i++) {
        items.push({ id: i });
      }
      this.setData({ items: items });
    }
  }
});
