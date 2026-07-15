Component({
  properties: {
    // 目标数据
    goal: {
      type: Object,
      value: {
        label: '',       // 目标名称
        current: 0,      // 当前值
        target: 100,     // 目标值
        unit: '',        // 单位
        type: 'progress' // 'progress' | 'budget' | 'streak'
      }
    },
    size: {
      type: String,
      value: 'medium'   // 'small' | 'medium'
    }
  },
  data: {
    percent: 0,
    color: '#4F8CFF',
    statusText: ''
  },
  observers: {
    'goal': function (goal) {
      this.updateProgress(goal);
    }
  },
  lifetimes: {
    attached: function () {
      this.updateProgress(this.properties.goal);
    }
  },
  methods: {
    updateProgress: function (goal) {
      if (!goal || !goal.target) return;
      var percent = Math.min(100, Math.round((goal.current / goal.target) * 100));
      var color = '#4F8CFF';
      var statusText = '';

      if (percent >= 100) {
        color = '#34C759';
        statusText = '已完成！';
      } else if (percent >= 80) {
        color = '#FF9500';
        statusText = '即将完成';
      } else if (percent >= 50) {
        color = '#4F8CFF';
        statusText = '进度过半';
      } else {
        color = '#8E8E93';
        statusText = '进度 ' + percent + '%';
      }

      if (goal.type === 'budget') {
        // 预算：越低越好，超支变红
        if (percent > 100) {
          color = '#FF3B30';
          statusText = '已超支！';
        } else if (percent >= 90) {
          color = '#FF9500';
          statusText = '即将超支';
        }
      }

      this.setData({
        percent: percent,
        color: color,
        statusText: statusText
      });
    }
  }
});
