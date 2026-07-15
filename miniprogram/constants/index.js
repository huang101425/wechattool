// Tabular 常量定义

var TEMPLATES = {
  bookkeeping: {
    name: '日常记账',
    icon: '💰',
    tag: '财务',
    desc: '记录每日收支，掌握消费习惯',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'category', label: '类别', type: 'tag', options: ['餐饮', '交通', '购物', '娱乐', '住房', '医疗', '教育', '其他'] },
      { key: 'amount', label: '金额', type: 'number', unit: '元' },
      { key: 'note', label: '备注', type: 'text' }
    ]
  },
  health: {
    name: '健康追踪',
    icon: '🏃',
    tag: '健康',
    desc: '追踪体重、运动和睡眠等健康指标',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'weight', label: '体重', type: 'number', unit: 'kg' },
      { key: 'exercise', label: '运动时长', type: 'number', unit: '分钟' },
      { key: 'sleep', label: '睡眠', type: 'number', unit: '小时' },
      { key: 'note', label: '备注', type: 'text' }
    ]
  },
  study: {
    name: '学习打卡',
    icon: '📚',
    tag: '学习',
    desc: '记录学习科目、时长和完成情况',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'subject', label: '科目', type: 'tag', options: ['语文', '数学', '英语', '物理', '化学', '编程', '其他'] },
      { key: 'duration', label: '时长', type: 'number', unit: '分钟' },
      { key: 'completed', label: '完成内容', type: 'text' },
      { key: 'note', label: '备注', type: 'text' }
    ]
  },
  inventory: {
    name: '库存管理',
    icon: '📦',
    tag: '工作',
    desc: '管理物品的入库、出库和库存数量',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'itemName', label: '物品名称', type: 'text' },
      { key: 'quantity', label: '数量', type: 'number', unit: '件' },
      { key: 'unitPrice', label: '单价', type: 'number', unit: '元' },
      { key: 'supplier', label: '供应商', type: 'text' }
    ]
  },
  reading: {
    name: '阅读笔记',
    icon: '📖',
    tag: '学习',
    desc: '记录读书进度、摘抄和心得体会',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'book', label: '书名', type: 'text' },
      { key: 'pages', label: '页数', type: 'number', unit: '页' },
      { key: 'rating', label: '评分', type: 'number', unit: '分' },
      { key: 'note', label: '笔记摘要', type: 'text' }
    ]
  },
  workout: {
    name: '健身打卡',
    icon: '💪',
    tag: '健康',
    desc: '记录每次训练的动作、组数和重量',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'exercise', label: '训练项目', type: 'tag', options: ['胸肌', '背部', '腿部', '肩部', '手臂', '核心', '有氧'] },
      { key: 'sets', label: '组数', type: 'number', unit: '组' },
      { key: 'duration', label: '时长', type: 'number', unit: '分钟' },
      { key: 'note', label: '备注', type: 'text' }
    ]
  },
  travel: {
    name: '旅行记录',
    icon: '✈️',
    tag: '生活',
    desc: '记录旅行中的城市、花费和见闻',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'city', label: '城市', type: 'text' },
      { key: 'expense', label: '花费', type: 'number', unit: '元' },
      { key: 'rating', label: '体验评分', type: 'number', unit: '分' },
      { key: 'note', label: '旅途见闻', type: 'text' }
    ]
  },
  pet: {
    name: '宠物记录',
    icon: '🐾',
    tag: '生活',
    desc: '记录宠物的饮食、体重和活动情况',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'food', label: '饮食', type: 'tag', options: ['狗粮', '猫粮', '零食', '罐头', '自制'] },
      { key: 'weight', label: '体重', type: 'number', unit: 'kg' },
      { key: 'activity', label: '活动', type: 'tag', options: ['散步', '玩耍', '训练', '洗澡', '体检'] },
      { key: 'note', label: '备注', type: 'text' }
    ]
  },
  habit: {
    name: '习惯追踪',
    icon: '✅',
    tag: '成长',
    desc: '培养好习惯，追踪每日完成情况',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'habit', label: '习惯', type: 'tag', options: ['早起', '阅读', '运动', '冥想', '写作', '喝水', '不熬夜'] },
      { key: 'completed', label: '是否完成', type: 'tag', options: ['✅ 完成', '❌ 未完成'] },
      { key: 'duration', label: '时长', type: 'number', unit: '分钟' },
      { key: 'note', label: '备注', type: 'text' }
    ]
  },
  subscription: {
    name: '订阅管理',
    icon: '📅',
    tag: '财务',
    desc: '管理各类会员订阅，避免自动续费浪费',
    columns: [
      { key: 'name', label: '服务名称', type: 'text' },
      { key: 'amount', label: '金额', type: 'number', unit: '元' },
      { key: 'cycle', label: '周期', type: 'tag', options: ['月付', '季付', '年付', '一次性'] },
      { key: 'nextPay', label: '下次扣款日', type: 'date', required: true },
      { key: 'note', label: '备注', type: 'text' }
    ]
  },
  mood: {
    name: '心情日记',
    icon: '🌈',
    tag: '生活',
    desc: '记录每日心情变化和生活小确幸',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'mood', label: '心情', type: 'tag', options: ['😊 开心', '😐 平静', '😢 低落', '😡 生气', '😰 焦虑', '🤩 兴奋'] },
      { key: 'event', label: '事件', type: 'text' },
      { key: 'grateful', label: '今日感恩', type: 'text' },
      { key: 'note', label: '日记', type: 'text' }
    ]
  },
  blank: {
    name: '通用空白',
    icon: '📋',
    tag: '通用',
    desc: '自由定义字段，万能记录模板',
    columns: [
      { key: 'date', label: '日期', type: 'date', required: true },
      { key: 'field1', label: '字段1', type: 'text' },
      { key: 'field2', label: '字段2', type: 'text' },
      { key: 'field3', label: '字段3', type: 'text' }
    ]
  }
};

// 模板标签分类
var TEMPLATE_TAGS = ['全部', '财务', '健康', '学习', '工作', '生活', '成长', '通用'];

var TEMPLATE_LIST = Object.keys(TEMPLATES).map(function (key) {
  return {
    key: key,
    name: TEMPLATES[key].name,
    icon: TEMPLATES[key].icon,
    tag: TEMPLATES[key].tag,
    desc: TEMPLATES[key].desc
  };
});

var COLUMN_TYPES = ['text', 'number', 'date', 'tag'];

var COLORS = {
  primary: '#4F8CFF',
  success: '#34C759',
  warning: '#FF9500',
  danger: '#FF3B30',
  bg: '#F5F5F7',
  card: '#FFFFFF',
  textPrimary: '#1D1D1F',
  textSecondary: '#86868B',
  border: '#E5E5EA',
  tagBg: '#E8F0FE',
  tagText: '#4F8CFF'
};

var TIME_GROUPS = [
  { key: 'today', label: '今天' },
  { key: 'yesterday', label: '昨天' },
  { key: 'this_week', label: '本周' },
  { key: 'this_month', label: '本月' },
  { key: 'earlier', label: '更早' }
];

var STORAGE_KEYS = {
  tablesCache: 'tables_cache',
  recordsPrefix: 'records_',
  draftPrefix: 'draft_',
  undoStackPrefix: 'undo_stack_',
  syncQueue: 'sync_queue',
  lastSyncTime: 'last_sync_time',
  userSettings: 'user_settings',
  onboardCompleted: 'onboard_completed'
};

// 默认表格配置（对齐 PRD tables schema）
var DEFAULT_TABLE_CONFIG = {
  icon: '📋',
  viewMode: 'table',          // 'table' | 'card'
  sortField: 'createdAt',
  sortOrder: 'desc',          // 'asc' | 'desc'
  statsConfig: [],            // e.g. ['amount_sum', 'amount_avg']
  isArchived: false
};

module.exports = {
  TEMPLATES: TEMPLATES,
  TEMPLATE_LIST: TEMPLATE_LIST,
  TEMPLATE_TAGS: TEMPLATE_TAGS,
  COLUMN_TYPES: COLUMN_TYPES,
  COLORS: COLORS,
  TIME_GROUPS: TIME_GROUPS,
  STORAGE_KEYS: STORAGE_KEYS,
  DEFAULT_TABLE_CONFIG: DEFAULT_TABLE_CONFIG
};
