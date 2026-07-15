var aiService = require('../../services/aiService');
var storageService = require('../../services/storageService');
var badgeService = require('../../services/badgeService');
var cloudService = require('../../services/cloudService');
var tableStore = require('../../store/tableStore');

Page({
  data: {
    messages: [],
    inputValue: '',
    loading: false,
    tables: [],
    activeTableId: '',
    activeTableName: '',
    activeColumns: [],
    showTablePicker: false,
    // 快捷操作
    quickActions: [
      { label: '📊 趋势分析', action: 'trend' },
      { label: '🔍 异常检测', action: 'anomaly' },
      { label: '💡 智能建议', action: 'advice' },
      { label: '📝 录入解析', action: 'parse' }
    ]
  },

  onLoad: function (options) {
    var tableId = options.tableId || '';
    var tableName = decodeURIComponent(options.tableName || '');
    var tables = tableStore.getState().tables;
    this.setData({ tables: tables });

    if (tableId && tableName) {
      var table = storageService.getTableById(tableId);
      this.selectTable(tableId, tableName, table ? table.columns : []);
      // 发送欢迎消息
      this.addBotMessage('你好！我是 Tabular AI 助手。\n\n我可以帮你：\n• 📊 分析「' + tableName + '」的数据趋势\n• 🔍 检测异常数据\n• 💡 提供智能建议\n• 📝 用自然语言录入数据\n• ❓ 回答关于数据的问题');
    } else {
      this.addBotMessage('你好！我是 Tabular AI 助手。\n\n请先选择一个表格，然后我可以帮你：\n• 📊 分析数据趋势\n• 🔍 检测异常\n• 💡 智能建议\n• 📝 自然语言录入\n• ❓ 回答数据问题');
    }
  },

  selectTable: function (tableId, tableName, columns) {
    this.setData({
      activeTableId: tableId,
      activeTableName: tableName,
      activeColumns: columns || []
    });
  },

  onToggleTablePicker: function () {
    this.setData({ showTablePicker: !this.data.showTablePicker });
  },

  onTableSelect: function (e) {
    var index = e.currentTarget.dataset.index;
    var table = this.data.tables[index];
    if (!table) return;
    this.selectTable(table._id, table.name, table.columns);
    this.setData({ showTablePicker: false });
    this.addBotMessage('已切换到「' + table.name + '」。请告诉我你想了解什么？');
  },

  onInputChange: function (e) {
    this.setData({ inputValue: e.detail.value });
  },

  onSend: function () {
    var val = this.data.inputValue.trim();
    if (!val) return;
    this.setData({ inputValue: '' });
    this.addUserMessage(val);
    this.handleMessage(val);
  },

  onQuickAction: function (e) {
    var action = e.currentTarget.dataset.action;
    if (!this.data.activeTableId) {
      this.addBotMessage('请先选择一个表格再使用快捷功能。');
      return;
    }
    var tableName = this.data.activeTableName;
    var prompts = {
      trend: '帮我分析「' + tableName + '」最近的数据趋势',
      anomaly: '帮我检测「' + tableName + '」是否有异常数据',
      advice: '根据「' + tableName + '」的数据给我一些建议',
      parse: '我要录入数据：'
    };
    this.setData({ inputValue: prompts[action] || '' });
  },

  handleMessage: function (text) {
    var that = this;
    var tableId = this.data.activeTableId;
    if (!tableId) {
      this.addBotMessage('请先选择一个表格，我好帮你分析数据。');
      return;
    }

    var table = storageService.getTableById(tableId);
    if (!table) {
      this.addBotMessage('找不到该表格，请返回重新选择。');
      return;
    }

    var columns = table.columns || [];

    this.setData({ loading: true });

    // 判断意图
    var intent = this.detectIntent(text);

    if (intent === 'parse') {
      // 自然语言录入
      this.handleNLParse(text, columns);
    } else if (intent === 'anomaly') {
      this.handleAnomalyDetection(columns);
    } else if (intent === 'advice') {
      this.handleGenerateAdvice(table.template, columns);
    } else if (intent === 'trend') {
      this.handleTrendAnalysis(columns);
    } else {
      // 默认：自然语言查询
      this.handleNLQuery(text, columns);
    }
  },

  detectIntent: function (text) {
    if (text.includes('录入') || text.includes('记录') || text.includes('添加') || text.includes('花了') || text.includes('买了')) return 'parse';
    if (text.includes('异常') || text.includes('检测') || text.includes('奇怪')) return 'anomaly';
    if (text.includes('建议') || text.includes('推荐') || text.includes('意见') || text.includes('优化')) return 'advice';
    if (text.includes('趋势') || text.includes('变化') || text.includes('走') || text.includes('排行')) return 'trend';
    return 'query';
  },

  handleNLParse: function (text, columns) {
    var that = this;
    aiService.quickParse(text, columns).then(function (parsed) {
      that.setData({ loading: false });
      if (Object.keys(parsed).length === 0) {
        that.addBotMessage('未能识别出结构化数据，请尝试类似"今天 餐饮 45 午餐"的格式。');
        return;
      }
      var msg = '已识别以下数据：\n';
      columns.forEach(function (col) {
        if (parsed[col.key] !== undefined && parsed[col.key] !== '') {
          msg += '• ' + col.label + '：' + parsed[col.key] + '\n';
        }
      });
      msg += '\n点击 [保存] 将数据写入表格。';
      that.addBotMessage(msg, {
        type: 'action',
        action: 'saveRecord',
        data: parsed,
        label: '💾 保存'
      });
    }).catch(function () {
      that.setData({ loading: false });
      // 本地降级
      var parsed = aiService.parseInputLocally(text, columns);
      var msg = '已识别（本地）：\n';
      columns.forEach(function (col) {
        if (parsed[col.key] !== undefined && parsed[col.key] !== '') {
          msg += '• ' + col.label + '：' + parsed[col.key] + '\n';
        }
      });
      that.addBotMessage(msg + '\n点击 [保存] 写入表格。', {
        type: 'action',
        action: 'saveRecord',
        data: parsed,
        label: '💾 保存'
      });
    });
  },

  handleNLQuery: function (text, columns) {
    var that = this;
    aiService.quickQuery(text, this.data.activeTableId, columns).then(function (result) {
      that.setData({ loading: false });
      if (result.success !== false && result.data) {
        var data = result.data;
        that.addBotMessage(data.text, data);
      } else {
        that.addBotMessage('抱歉，暂时无法回答这个问题。你可以试试"本月花了多少"、"趋势怎么样"等问题。');
      }
    }).catch(function () {
      that.setData({ loading: false });
      that.addBotMessage('查询出错了，请稍后重试。');
    });
  },

  handleTrendAnalysis: function (columns) {
    var that = this;
    aiService.trendAnalysis(this.data.activeTableId, columns, 30).then(function (result) {
      that.setData({ loading: false });
      if (result.success !== false && result.data) {
        var data = result.data;
        that.addBotMessage(data.advice, {
          type: 'trend',
          trends: data.trends
        });
      } else {
        that.addBotMessage('趋势分析失败，请确保表格中有数值列。');
      }
    }).catch(function () {
      that.setData({ loading: false });
      that.addBotMessage('分析出错了，请稍后重试。');
    });
  },

  handleAnomalyDetection: function (columns) {
    var that = this;
    aiService.anomalyDetection(this.data.activeTableId, columns).then(function (result) {
      that.setData({ loading: false });
      if (result.success !== false && result.data) {
        that.addBotMessage(result.data.text);
      } else {
        that.addBotMessage('异常检测失败，请稍后重试。');
      }
    }).catch(function () {
      that.setData({ loading: false });
      that.addBotMessage('检测出错了，请稍后重试。');
    });
  },

  handleGenerateAdvice: function (template, columns) {
    var that = this;
    aiService.generateAdvice(this.data.activeTableId, template, columns).then(function (result) {
      that.setData({ loading: false });
      if (result.success !== false && result.data) {
        that.addBotMessage(result.data.text);
      } else {
        that.addBotMessage('建议生成失败，请稍后重试。');
      }
    }).catch(function () {
      that.setData({ loading: false });
      var advices = ['保持数据记录的连续性，规律的数据更有价值。', '定期回顾数据，发现隐藏的模式和趋势。', '设置目标可以让记录更有方向感。'];
      that.addBotMessage('💡 ' + advices.join('\n'));
    });
  },

  // ============ 消息操作 ============

  addUserMessage: function (text) {
    var msgs = this.data.messages;
    msgs.push({ role: 'user', content: text, id: 'u_' + Date.now() });
    this.setData({ messages: msgs });
    this.scrollToBottom();
  },

  addBotMessage: function (text, data) {
    var msgs = this.data.messages;
    msgs.push({
      role: 'bot',
      content: text,
      data: data || null,
      id: 'b_' + Date.now()
    });
    this.setData({ messages: msgs });
    this.scrollToBottom();
  },

  scrollToBottom: function () {
    var that = this;
    setTimeout(function () {
      wx.pageScrollTo({ scrollTop: 999999, duration: 200 });
    }, 100);
  },

  onSaveRecordFromAI: function (e) {
    var parsed = e.currentTarget.dataset.parsed;
    if (!parsed) return;
    var tableId = this.data.activeTableId;

    var newRecord = {
      _id: 'ai_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      tableId: tableId,
      data: parsed,
      media: [],
      isDeleted: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    storageService.addRecordToCache(tableId, newRecord);
    var syncService = require('../../services/syncService');
    syncService.addToQueue({ action: 'addRecord', tableId: tableId, payload: parsed });

    this.addBotMessage('✅ 已保存！');
    wx.showToast({ title: 'AI 录入成功', icon: 'success' });
  },

  onClearChat: function () {
    this.setData({ messages: [] });
    this.addBotMessage('对话已清空。有什么可以帮你的吗？');
  }
});
