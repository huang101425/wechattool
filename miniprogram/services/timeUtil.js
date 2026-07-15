// 时间格式化与分组工具

function formatDate(dateStr) {
  if (!dateStr) return '';
  var d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  var M = d.getMonth() + 1;
  var D = d.getDate();
  return (M < 10 ? '0' + M : M) + '/' + (D < 10 ? '0' + D : D);
}

function formatFullDate(dateStr) {
  if (!dateStr) return '';
  var d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
}

function formatTime(isoStr) {
  if (!isoStr) return '';
  var d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  var h = d.getHours();
  var m = d.getMinutes();
  return (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m);
}

function formatRelative(dateStr) {
  if (!dateStr) return '';
  var now = Date.now();
  var d = new Date(dateStr).getTime();
  if (isNaN(d)) return '';
  var diff = now - d;
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
  if (diff < 604800000) return Math.floor(diff / 86400000) + '天前';
  return formatDate(dateStr);
}

function getTimeGroup(dateStr) {
  if (!dateStr) return { key: 'earlier', label: '更早', order: 999 };

  var target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  var targetTime = target.getTime();

  var now = new Date();
  now.setHours(0, 0, 0, 0);
  var todayTime = now.getTime();

  var yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  var yesterdayTime = yesterday.getTime();

  var dayOfWeek = now.getDay();
  dayOfWeek = dayOfWeek === 0 ? 7 : dayOfWeek;
  var weekStart = new Date(now);
  weekStart.setDate(weekStart.getDate() - dayOfWeek + 1);
  var weekStartTime = weekStart.getTime();

  var monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  var monthStartTime = monthStart.getTime();

  if (targetTime >= todayTime) return { key: 'today', label: '今天', order: 0 };
  if (targetTime >= yesterdayTime) return { key: 'yesterday', label: '昨天', order: 1 };
  if (targetTime >= weekStartTime) return { key: 'this_week', label: '本周', order: 2 };
  if (targetTime >= monthStartTime) return { key: 'this_month', label: '本月', order: 3 };
  return { key: 'earlier', label: '更早', order: 999 };
}

function groupRecords(records, dateField) {
  if (!records || !records.length) return [];

  var groups = {};
  var sorted = records.slice().sort(function (a, b) {
    var da = a.data && a.data[dateField] ? a.data[dateField] : '';
    var db = b.data && b.data[dateField] ? b.data[dateField] : '';
    if (da > db) return -1;
    if (da < db) return 1;
    return 0;
  });

  sorted.forEach(function (record) {
    var dateVal = record.data && record.data[dateField] ? record.data[dateField] : '';
    var group = getTimeGroup(dateVal);
    if (!groups[group.key]) {
      groups[group.key] = {
        groupKey: group.key,
        groupLabel: group.label,
        order: group.order,
        records: []
      };
    }
    groups[group.key].records.push(record);
  });

  var TIME_GROUPS = require('../constants/index').TIME_GROUPS;
  var groupOrder = {};
  TIME_GROUPS.forEach(function (g, i) { groupOrder[g.key] = i; });

  return Object.keys(groups)
    .map(function (k) { return groups[k]; })
    .sort(function (a, b) {
      if (a.order !== b.order) return a.order - b.order;
      return 0;
    });
}

module.exports = {
  formatDate: formatDate,
  formatFullDate: formatFullDate,
  formatTime: formatTime,
  formatRelative: formatRelative,
  getTimeGroup: getTimeGroup,
  groupRecords: groupRecords
};
