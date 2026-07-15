// 列编辑面板 — 新增/删除/排序/重命名列
Component({
  properties: {
    columns: {
      type: Array,
      value: []
    }
  },

  data: {
    localColumns: [],
    addingNew: false,
    newColumn: { key: '', label: '', type: 'text', optionsText: '' },
    editingIdx: -1,
    typeOptions: [
      { value: 'text', label: '文本' },
      { value: 'number', label: '数字' },
      { value: 'date', label: '日期' },
      { value: 'tag', label: '标签' }
    ],
    showTypePicker: false,
    dragIdx: -1
  },

  lifetimes: {
    attached: function () {
      this.setData({ localColumns: JSON.parse(JSON.stringify(this.properties.columns || [])) });
    }
  },

  methods: {
    // --- 开始新增列 ---
    onAddColumn: function () {
      this.setData({
        addingNew: true,
        editingIdx: -1,
        newColumn: { key: '', label: '', type: 'text', optionsText: '' }
      });
    },

    onNewKeyInput: function (e) {
      this.setData({ 'newColumn.key': e.detail.value });
    },

    onNewLabelInput: function (e) {
      this.setData({ 'newColumn.label': e.detail.value });
    },

    onNewOptionsInput: function (e) {
      this.setData({ 'newColumn.optionsText': e.detail.value });
    },

    onTypeSelect: function (e) {
      var idx = parseInt(e.detail.value);
      var types = ['text', 'number', 'date', 'tag'];
      this.setData({ 'newColumn.type': types[idx] });
    },

    onConfirmNew: function () {
      var nc = this.data.newColumn;
      if (!nc.key || !nc.key.trim()) {
        wx.showToast({ title: '请输入字段标识', icon: 'none' });
        return;
      }
      if (!nc.label || !nc.label.trim()) {
        wx.showToast({ title: '请输入显示名称', icon: 'none' });
        return;
      }
      // 检查 key 重复
      var cols = this.data.localColumns;
      for (var i = 0; i < cols.length; i++) {
        if (cols[i].key === nc.key.trim()) {
          wx.showToast({ title: '字段标识已存在', icon: 'none' });
          return;
        }
      }

      var newCol = {
        key: nc.key.trim(),
        label: nc.label.trim(),
        type: nc.type
      };
      if (nc.type === 'tag' && nc.optionsText.trim()) {
        newCol.options = nc.optionsText.split(/[,，\s]+/).filter(function (v) { return v; });
      }
      if (nc.type === 'number' && nc.unit) {
        newCol.unit = nc.unit;
      }

      cols.push(newCol);
      this.setData({ localColumns: cols, addingNew: false, newColumn: { key: '', label: '', type: 'text', optionsText: '' } });
    },

    onCancelNew: function () {
      this.setData({ addingNew: false, editingIdx: -1, newColumn: { key: '', label: '', type: 'text', optionsText: '' } });
    },

    // --- 编辑已有列 ---
    onEditColumn: function (e) {
      var idx = e.currentTarget.dataset.idx;
      var col = this.data.localColumns[idx];
      this.setData({
        addingNew: false,
        editingIdx: idx,
        newColumn: {
          key: col.key,
          label: col.label,
          type: col.type,
          optionsText: col.options ? col.options.join(', ') : ''
        }
      });
    },

    onConfirmEdit: function () {
      var nc = this.data.newColumn;
      if (!nc.label.trim()) {
        wx.showToast({ title: '请输入显示名称', icon: 'none' });
        return;
      }
      var idx = this.data.editingIdx;
      var cols = this.data.localColumns;
      cols[idx].key = nc.key;
      cols[idx].label = nc.label.trim();
      cols[idx].type = nc.type;
      if (nc.type === 'tag' && nc.optionsText.trim()) {
        cols[idx].options = nc.optionsText.split(/[,，\s]+/).filter(function (v) { return v; });
      } else if (nc.type === 'tag') {
        delete cols[idx].options;
      }
      this.setData({ localColumns: cols, editingIdx: -1, newColumn: { key: '', label: '', type: 'text', optionsText: '' } });
    },

    // --- 删除列 ---
    onDeleteColumn: function (e) {
      var idx = e.currentTarget.dataset.idx;
      var col = this.data.localColumns[idx];
      var that = this;

      wx.showModal({
        title: '删除列',
        content: '确定删除「' + col.label + '」？该列所有数据将丢失。',
        confirmText: '删除',
        confirmColor: '#FF3B30',
        success: function (res) {
          if (res.confirm) {
            var cols = that.data.localColumns;
            cols.splice(idx, 1);
            that.setData({ localColumns: cols });
          }
        }
      });
    },

    // --- 排序：上移/下移 ---
    onMoveUp: function (e) {
      var idx = e.currentTarget.dataset.idx;
      if (idx === 0) return;
      var cols = this.data.localColumns;
      var tmp = cols[idx];
      cols[idx] = cols[idx - 1];
      cols[idx - 1] = tmp;
      this.setData({ localColumns: cols });
    },

    onMoveDown: function (e) {
      var idx = e.currentTarget.dataset.idx;
      var cols = this.data.localColumns;
      if (idx >= cols.length - 1) return;
      var tmp = cols[idx];
      cols[idx] = cols[idx + 1];
      cols[idx + 1] = tmp;
      this.setData({ localColumns: cols });
    },

    // --- 保存并触发事件 ---
    onSave: function () {
      // 校验至少有一列
      if (this.data.localColumns.length === 0) {
        wx.showToast({ title: '至少保留一列', icon: 'none' });
        return;
      }
      this.triggerEvent('save', { columns: this.data.localColumns });
    },

    onCancel: function () {
      this.triggerEvent('cancel');
    },

    // 阻止冒泡
    noop: function () {}
  }
});
