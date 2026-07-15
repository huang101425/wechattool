// 成就徽章定义 — 对标多邻国/Keep 成就系统

var BADGES = [
  // ========== 入门成就 ==========
  {
    id: 'first_record',
    name: '初次记录',
    icon: '🥇',
    description: '添加第一条记录',
    category: '入门',
    condition: { totalRecords: 1 }
  },
  {
    id: 'ten_records',
    name: '十全十美',
    icon: '🥈',
    description: '累计记录 10 条',
    category: '入门',
    condition: { totalRecords: 10 }
  },
  {
    id: 'first_table',
    name: '初建表格',
    icon: '🥉',
    description: '创建第一个表格',
    category: '入门',
    condition: { tableCount: 1 }
  },

  // ========== 进阶成就 ==========
  {
    id: 'hundred_records',
    name: '百条记录',
    icon: '✍️',
    description: '累计记录 100 条',
    category: '进阶',
    condition: { totalRecords: 100 }
  },
  {
    id: 'streak_7',
    name: '连续7天',
    icon: '🔥',
    description: '连续 7 天打卡记录',
    category: '进阶',
    condition: { streakDays: 7 }
  },
  {
    id: 'streak_30',
    name: '月度达人',
    icon: '📅',
    description: '连续 30 天打卡记录',
    category: '进阶',
    condition: { streakDays: 30 }
  },
  {
    id: 'five_tables',
    name: '表格达人',
    icon: '📊',
    description: '创建 5 个以上表格',
    category: '进阶',
    condition: { tableCount: 5 }
  },

  // ========== 达人成就 ==========
  {
    id: 'thousand_records',
    name: '千条记录',
    icon: '🏆',
    description: '累计记录 1000 条',
    category: '达人',
    condition: { totalRecords: 1000 }
  },
  {
    id: 'streak_100',
    name: '百日坚持',
    icon: '💎',
    description: '连续 100 天打卡记录',
    category: '达人',
    condition: { streakDays: 100 }
  },
  {
    id: 'ten_thousand',
    name: '万元记录',
    icon: '💰',
    description: '记账金额累计超过 10,000',
    category: '达人',
    condition: { totalAmount: 10000 }
  }
];

module.exports = BADGES;
