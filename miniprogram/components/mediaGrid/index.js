Component({
  properties: {
    // 媒体列表 [{ type: 'image', thumbPath: '...', cloudPath: '...' }]
    media: {
      type: Array,
      value: []
    },
    // 最大显示数量
    maxDisplay: {
      type: Number,
      value: 9
    },
    // 是否可编辑
    editable: {
      type: Boolean,
      value: false
    },
    // 预览模式: 'grid' | 'compact' (行内小图)
    mode: {
      type: String,
      value: 'compact'
    }
  },
  methods: {
    onImageTap: function (e) {
      var index = e.currentTarget.dataset.index;
      var media = this.properties.media;
      var urls = [];
      for (var i = 0; i < media.length; i++) {
        if (media[i].type === 'image') {
          urls.push(media[i].cloudPath || media[i].thumbPath);
        }
      }
      if (urls.length > 0) {
        wx.previewImage({
          current: urls[index] || urls[0],
          urls: urls
        });
      }
    },
    onAddTap: function () {
      this.triggerEvent('addmedia');
    },
    onRemoveTap: function (e) {
      var index = e.currentTarget.dataset.index;
      this.triggerEvent('removemedia', { index: index });
    }
  }
});
