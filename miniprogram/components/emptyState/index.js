Component({
  properties: {
    // 场景: 'no-tables' | 'no-records' | 'no-results' | 'recycle-empty' | 'chart-empty'
    scene: {
      type: String,
      value: 'no-records'
    },
    title: {
      type: String,
      value: ''
    },
    description: {
      type: String,
      value: ''
    },
    actionText: {
      type: String,
      value: ''
    },
    showAction: {
      type: Boolean,
      value: false
    }
  },
  data: {
    sceneConfig: {
      'no-tables': { icon: '🖼️', title: '还没有表格', desc: '创建你的第一个表格，开始记录一切' },
      'no-records': { icon: '📝', title: '暂无记录', desc: '在上方录入第一条数据' },
      'no-results': { icon: '🔍', title: '无匹配结果', desc: '尝试更换搜索关键词' },
      'recycle-empty': { icon: '✨', title: '回收站为空', desc: '删除的表格和记录会出现在这里' },
      'chart-empty': { icon: '📊', title: '暂无分析数据', desc: '添加更多记录以生成图表分析' }
    }
  },
  methods: {
    onActionTap: function () {
      this.triggerEvent('action');
    }
  }
});
