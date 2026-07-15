// 新手引导 — 首次使用分步教程，引导用户了解核心功能

var STORAGE_KEYS = require('../../constants/index').STORAGE_KEYS;

var STEPS = [
  {
    id: 'step1',
    title: '创建表格',
    desc: '选择模板，创建你的第一张智能表格。支持记账、健康、学习等 12+ 场景。',
    icon: '📋',
    highlight: 'top'
  },
  {
    id: 'step2',
    title: '录入数据',
    desc: '在表格详情页快速录入数据，支持批量模式、撤销重做、CSV导入等多种方式。',
    icon: '✍️',
    highlight: 'top'
  },
  {
    id: 'step3',
    title: '分析洞察',
    desc: '进入图表分析页，查看折线图、饼图、日历热力图，洞察数据趋势。',
    icon: '📊',
    highlight: 'top'
  },
  {
    id: 'step4',
    title: 'AI 助手',
    desc: '用自然语言录入数据、查询分析，让 AI 帮你发现数据中的规律和异常。',
    icon: '🤖',
    highlight: 'top'
  },
  {
    id: 'step5',
    title: '开始使用',
    desc: 'Tabular 支持离线操作和云端同步，数据安全无忧。祝你记录愉快！',
    icon: '🚀',
    highlight: 'center'
  }
];

Component({
  properties: {
    show: { type: Boolean, value: false }
  },

  data: {
    steps: STEPS,
    currentStep: 0,
    totalSteps: STEPS.length,
    isLastStep: false,
    isFirstStep: true
  },

  observers: {
    'show': function (val) {
      if (val) {
        this.setData({ currentStep: 0, isFirstStep: true, isLastStep: STEPS.length === 1 });
      }
    }
  },

  methods: {
    onPrev: function () {
      var prev = Math.max(0, this.data.currentStep - 1);
      this.setData({
        currentStep: prev,
        isFirstStep: prev === 0,
        isLastStep: prev === STEPS.length - 1
      });
    },

    onNext: function () {
      var next = this.data.currentStep + 1;
      if (next >= STEPS.length) {
        this.onComplete();
        return;
      }
      this.setData({
        currentStep: next,
        isFirstStep: false,
        isLastStep: next === STEPS.length - 1
      });
    },

    onSkip: function () {
      this.onComplete();
    },

    onComplete: function () {
      // 标记引导完成
      try {
        wx.setStorageSync(STORAGE_KEYS.onboardCompleted, true);
      } catch (e) {}

      this.triggerEvent('close');
    }
  }
});
