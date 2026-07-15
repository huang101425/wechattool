Component({
  properties: {
    columns: {
      type: Array,
      value: []
    },
    editData: {
      type: Object,
      value: null
    },
    batchMode: {
      type: Boolean,
      value: false
    },
    batchCount: {
      type: Number,
      value: 0
    },
    editingRecordId: {
      type: String,
      value: ''
    }
  },
  data: {
    formData: {},
    dateDisplay: '',
    tagIndexMap: {},
    media: []  // 附件列表 [{ thumbPath, cloudPath, type: 'image' }]
  },
  observers: {
    'columns, editData': function () {
      this.initFormData();
    }
  },
  lifetimes: {
    attached: function () {
      this.initFormData();
    }
  },
  methods: {
    initFormData: function () {
      var formData = {};
      var tagIndexMap = {};
      var dateDisplay = '';
      var columns = this.properties.columns || [];
      var editData = this.properties.editData;

      columns.forEach(function (col) {
        if (col.type === 'date') {
          if (editData && editData[col.key]) {
            formData[col.key] = editData[col.key];
            dateDisplay = editData[col.key];
          } else {
            var today = new Date();
            var y = today.getFullYear();
            var M = today.getMonth() + 1;
            var D = today.getDate();
            formData[col.key] = y + '-' + (M < 10 ? '0' + M : M) + '-' + (D < 10 ? '0' + D : D);
            dateDisplay = formData[col.key];
          }
        } else if (col.type === 'tag') {
          var val = editData && editData[col.key] ? editData[col.key] : (col.options && col.options[0] ? col.options[0] : '');
          formData[col.key] = val;
          if (col.options) {
            var idx = col.options.indexOf(val);
            tagIndexMap[col.key] = idx >= 0 ? idx : 0;
          }
        } else {
          formData[col.key] = editData ? (editData[col.key] || '') : '';
        }
      });

      this.setData({ formData: formData, tagIndexMap: tagIndexMap, dateDisplay: dateDisplay, media: [] });
    },

    onFieldInput: function (e) {
      var key = e.currentTarget.dataset.key;
      var formData = this.data.formData;
      formData[key] = e.detail.value;
      this.setData({ formData: formData });
    },

    onDateChange: function (e) {
      var key = e.currentTarget.dataset.key;
      var formData = this.data.formData;
      formData[key] = e.detail.value;
      this.setData({ formData: formData, dateDisplay: e.detail.value });
    },

    onTagChange: function (e) {
      var key = e.currentTarget.dataset.key;
      var idx = parseInt(e.detail.value);
      var col = this.getColumnByKey(key);
      if (col && col.options) {
        var formData = this.data.formData;
        formData[key] = col.options[idx];
        var tagIndexMap = this.data.tagIndexMap;
        tagIndexMap[key] = idx;
        this.setData({ formData: formData, tagIndexMap: tagIndexMap });
      }
    },

    getColumnByKey: function (key) {
      var columns = this.properties.columns || [];
      for (var i = 0; i < columns.length; i++) {
        if (columns[i].key === key) return columns[i];
      }
      return null;
    },

    getTagOptions: function (col) {
      return (col && col.options) ? col.options : [];
    },

    // ===== 附件操作 =====
    onMediaTap: function () {
      var that = this;
      var currentCount = this.data.media.length;
      if (currentCount >= 9) {
        wx.showToast({ title: '最多添加 9 张图片', icon: 'none' });
        return;
      }

      wx.showActionSheet({
        itemList: ['拍照', '从相册选择'],
        success: function (res) {
          if (res.tapIndex === 0) {
            that.takePhoto();
          } else if (res.tapIndex === 1) {
            that.chooseFromAlbum();
          }
        }
      });
    },

    takePhoto: function () {
      var that = this;
      wx.chooseImage({
        count: 1,
        sourceType: ['camera'],
        success: function (res) {
          that.processImage(res.tempFilePaths[0]);
        }
      });
    },

    chooseFromAlbum: function () {
      var that = this;
      wx.chooseImage({
        count: 1,
        sourceType: ['album'],
        success: function (res) {
          that.processImage(res.tempFilePaths[0]);
        }
      });
    },

    processImage: function (tempPath) {
      var that = this;
      // 压缩图片
      wx.compressImage({
        src: tempPath,
        quality: 80,
        success: function (res) {
          var media = that.data.media;
          media.push({
            type: 'image',
            thumbPath: res.tempFilePath,
            cloudPath: res.tempFilePath, // 暂存本地路径，同步后替换
            id: 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)
          });
          that.setData({ media: media });
        },
        fail: function () {
          // 压缩失败直接使用原图
          var media = that.data.media;
          media.push({
            type: 'image',
            thumbPath: tempPath,
            cloudPath: tempPath,
            id: 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5)
          });
          that.setData({ media: media });
        }
      });
    },

    onRemoveMedia: function (e) {
      var index = e.detail.index;
      var media = this.data.media;
      media.splice(index, 1);
      this.setData({ media: media });
    },

    // ===== 提交 =====
    onSubmit: function () {
      var formData = this.data.formData;
      var columns = this.properties.columns || [];
      for (var i = 0; i < columns.length; i++) {
        if (columns[i].required && !formData[columns[i].key]) {
          wx.showToast({ title: '请填写 ' + columns[i].label, icon: 'none' });
          return;
        }
      }
      this.triggerEvent('submit', {
        data: formData,
        media: this.data.media
      });
    },

    onClear: function () {
      this.initFormData();
      this.triggerEvent('clear');
    },

    onToggleBatch: function () {
      this.triggerEvent('togglebatch');
    }
  }
});
