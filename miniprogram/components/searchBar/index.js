// 搜索栏 — 实时过滤
Component({
  properties: {
    placeholder: {
      type: String,
      value: '搜索记录...'
    },
    columns: {
      type: Array,
      value: []
    }
  },

  data: {
    keyword: '',
    focused: false
  },

  methods: {
    onInput: function (e) {
      var kw = e.detail.value;
      this.setData({ keyword: kw });
      this.triggerEvent('search', { keyword: kw });
    },

    onClear: function () {
      this.setData({ keyword: '' });
      this.triggerEvent('search', { keyword: '' });
    },

    onFocus: function () {
      this.setData({ focused: true });
    },

    onBlur: function () {
      this.setData({ focused: false });
    },

    onCancel: function () {
      this.setData({ keyword: '', focused: false });
      this.triggerEvent('search', { keyword: '' });
      this.triggerEvent('cancel');
    }
  }
});
