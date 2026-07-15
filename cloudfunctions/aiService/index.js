// aiService — AI 解析/查询/趋势分析/异常检测
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// ============ 工具函数 ============

function parseDateStr(str) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const match = str.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) return new Date(+match[1], +match[2] - 1, +match[3]);
  if (str.includes('今天')) return today;
  if (str.includes('昨天')) return new Date(today - 86400000);
  if (str.includes('本周')) return new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  if (str.includes('本月')) return new Date(today.getFullYear(), today.getMonth(), 1);
  if (str.includes('上月')) return new Date(today.getFullYear(), today.getMonth() - 1, 1);
  if (str.includes('今年')) return new Date(today.getFullYear(), 0, 1);
  return today;
}

// ============ parseInput — 自然语言录入 ============

async function parseInput(event) {
  try {
    const d = event.data || event;
    const text = (d.text || '').trim();
    const columns = d.columns || [];

    if (!text) return { success: false, errMsg: '请输入内容' };

    // 基于模板列的智能解析
    const parsed = {};
    const colMap = {};
    columns.forEach(c => { colMap[c.key] = c; });

    // 日期提取
    const dateCol = columns.find(c => c.type === 'date');
    if (dateCol) {
      const dateMatch = text.match(/(\d{4}-\d{1,2}-\d{1,2})/);
      if (dateMatch) {
        parsed[dateCol.key] = dateMatch[1];
      } else {
        parsed[dateCol.key] = new Date().toISOString().slice(0, 10);
      }
    }

    // 数字提取
    const numberCols = columns.filter(c => c.type === 'number');
    const numMatches = text.match(/[\d.]+/g);
    if (numMatches && numberCols.length > 0) {
      for (let i = 0; i < Math.min(numberCols.length, numMatches.length); i++) {
        parsed[numberCols[i].key] = parseFloat(numMatches[i]);
      }
    }

    // 标签提取
    const tagCols = columns.filter(c => c.type === 'tag' && c.options);
    for (const tagCol of tagCols) {
      for (const opt of (tagCol.options || [])) {
        if (text.includes(opt)) {
          parsed[tagCol.key] = opt;
          break;
        }
      }
      if (!parsed[tagCol.key] && tagCol.options && tagCol.options.length > 0) {
        parsed[tagCol.key] = tagCol.options[0];
      }
    }

    // 文本列
    const textCols = columns.filter(c => c.type === 'text' && !parsed[c.key]);
    if (textCols.length > 0) {
      // 将剩下的文字作为备注
      let remaining = text;
      Object.values(parsed).forEach(v => {
        remaining = remaining.replace(String(v), '').trim();
      });
      remaining = remaining.replace(/[\d.]+/g, '').trim();
      if (remaining) {
        for (const tc of textCols) {
          parsed[tc.key] = remaining;
          break;
        }
      }
    }

    return { success: true, data: { parsed, original: text } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ nlQuery — 自然语言查询 ============

async function nlQuery(event) {
  try {
    const d = event.data || event;
    const question = (d.question || '').trim();
    const tableId = d.tableId;
    const columns = d.columns || [];

    if (!question || !tableId) return { success: false, errMsg: '参数不完整' };

    // 获取记录
    const res = await db.collection('tabular_records')
      .where({ tableId, isDeleted: false })
      .orderBy('createdAt', 'desc')
      .limit(500)
      .get();
    const records = res.data;
    if (!records.length) return { success: true, data: { type: 'text', text: '暂无数据记录。', records: [] } };

    // 意图识别
    let ql = question.toLowerCase();

    // 统计类: 多少/总共/平均/最高/最低
    if (ql.includes('多少') || ql.includes('总共') || ql.includes('合计') || ql.includes('sum')) {
      return handleSum(records, columns, question);
    }
    if (ql.includes('平均') || ql.includes('avg')) {
      return handleAvg(records, columns, question);
    }
    if (ql.includes('最高') || ql.includes('最大') || ql.includes('max')) {
      return handleMax(records, columns, question);
    }
    if (ql.includes('最低') || ql.includes('最小') || ql.includes('min')) {
      return handleMin(records, columns, question);
    }
    if (ql.includes('排名') || ql.includes('top') || ql.includes('排行榜')) {
      return handleTop(records, columns, question);
    }
    if (ql.includes('趋势') || ql.includes('变化') || ql.includes('走')) {
      return handleTrend(records, columns, question);
    }

    // 默认分析
    return handleTrend(records, columns, question);
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

function findNumberCol(columns, question) {
  const numCols = columns.filter(c => c.type === 'number');
  for (const c of numCols) {
    if (question.includes(c.label)) return c;
  }
  return numCols[0];
}

function parseTimeRange(question, records) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let startDate = null;

  if (question.includes('本月') || question.includes('这个月')) {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (question.includes('上月') || question.includes('上个月')) {
    startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endDate = new Date(now.getFullYear(), now.getMonth(), 0);
    return { startDate, endDate };
  } else if (question.includes('本周') || question.includes('这周')) {
    startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
  } else if (question.includes('上周')) {
    startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() - 7);
    const endDate = new Date(startDate.getTime() + 6 * 86400000);
    return { startDate, endDate };
  } else if (question.includes('今年')) {
    startDate = new Date(now.getFullYear(), 0, 1);
  }

  if (startDate) {
    return { startDate, endDate: now };
  }

  // 按日期范围匹配: 7天
  const dayMatch = question.match(/(\d+)\s*天/);
  if (dayMatch) {
    startDate = new Date(now - (+dayMatch[1]) * 86400000);
    return { startDate, endDate: now };
  }

  return { startDate: null, endDate: null };
}

function filterByTime(records, startDate, endDate) {
  return records.filter(r => {
    const d = r.data && (r.data.date || r.createdAt);
    if (!d) return true;
    const rd = new Date(d);
    if (startDate && rd < startDate) return false;
    if (endDate && rd > endDate) return false;
    return true;
  });
}

function handleSum(records, columns, question) {
  const numCol = findNumberCol(columns, question);
  const { startDate, endDate } = parseTimeRange(question, records);
  const filtered = filterByTime(records, startDate, endDate);
  let total = 0;
  filtered.forEach(r => { if (r.data && r.data[numCol.key]) total += parseFloat(r.data[numCol.key]) || 0; });
  const label = question.includes('本月') ? '本月' : question.includes('上周') ? '上周' :
    question.includes('今年') ? '今年' : '总计';
  return {
    success: true,
    data: {
      type: 'stats',
      stats: [{
        label: label + numCol.label + '合计',
        value: Math.round(total * 100) / 100,
        unit: numCol.unit || ''
      }, {
        label: '共 ' + filtered.length + ' 条记录',
        value: ''
      }],
      text: label + numCol.label + '合计 ' + (Math.round(total * 100) / 100) + (numCol.unit || '') + '，共 ' + filtered.length + ' 条记录'
    }
  };
}

function handleAvg(records, columns, question) {
  const numCol = findNumberCol(columns, question);
  const { startDate, endDate } = parseTimeRange(question, records);
  const filtered = filterByTime(records, startDate, endDate);
  let total = 0, count = 0;
  filtered.forEach(r => { if (r.data && r.data[numCol.key]) { total += parseFloat(r.data[numCol.key]) || 0; count++; } });
  const avg = count > 0 ? Math.round(total / count * 100) / 100 : 0;
  return {
    success: true,
    data: {
      type: 'stats',
      stats: [{ label: '平均' + numCol.label, value: avg, unit: numCol.unit || '' },
        { label: '记录数', value: count }],
      text: '平均' + numCol.label + ' ' + avg + (numCol.unit || '') + '，共 ' + count + ' 条记录'
    }
  };
}

function handleMax(records, columns, question) {
  const numCol = findNumberCol(columns, question);
  let maxVal = -Infinity, maxRecord = null;
  records.forEach(r => {
    if (r.data && r.data[numCol.key]) {
      var v = parseFloat(r.data[numCol.key]) || 0;
      if (v > maxVal) { maxVal = v; maxRecord = r; }
    }
  });
  return {
    success: true,
    data: {
      type: 'stats',
      stats: [{ label: '最高' + numCol.label, value: maxVal, unit: numCol.unit || '' },
        { label: '日期', value: (maxRecord && maxRecord.data && maxRecord.data.date) || '-' }],
      text: '最高' + numCol.label + '为 ' + maxVal + (numCol.unit || '')
    }
  };
}

function handleMin(records, columns, question) {
  const numCol = findNumberCol(columns, question);
  let minVal = Infinity, minRecord = null;
  records.forEach(r => {
    if (r.data && r.data[numCol.key]) {
      var v = parseFloat(r.data[numCol.key]) || 0;
      if (v < minVal) { minVal = v; minRecord = r; }
    }
  });
  return {
    success: true,
    data: {
      type: 'stats',
      stats: [{ label: '最低' + numCol.label, value: minVal === Infinity ? 0 : minVal, unit: numCol.unit || '' },
        { label: '日期', value: (minRecord && minRecord.data && minRecord.data.date) || '-' }],
      text: '最低' + numCol.label + '为 ' + (minVal === Infinity ? '0' : minVal) + (numCol.unit || '')
    }
  };
}

function handleTop(records, columns, question) {
  const numCol = findNumberCol(columns, question);
  const sorted = records.slice()
    .filter(r => r.data && r.data[numCol.key])
    .sort((a, b) => (parseFloat(b.data[numCol.key]) || 0) - (parseFloat(a.data[numCol.key]) || 0))
    .slice(0, 5);
  return {
    success: true,
    data: {
      type: 'list',
      items: sorted.map(r => ({
        label: (r.data && (r.data.date || r.data.note || '')) || '-',
        value: parseFloat(r.data[numCol.key]) || 0,
        unit: numCol.unit || ''
      })),
      text: numCol.label + '排名前 5'
    }
  };
}

function handleTrend(records, columns, question) {
  const numCol = findNumberCol(columns, question);
  if (!numCol) return { success: true, data: { type: 'text', text: '请指定要分析的数值列' } };

  // 按日期分组
  const dailyMap = {};
  records.forEach(r => {
    const date = r.data && (r.data.date || '');
    const day = String(date).slice(0, 10);
    if (!day) return;
    if (!dailyMap[day]) dailyMap[day] = 0;
    dailyMap[day] += parseFloat(r.data[numCol.key]) || 0;
  });

  const days = Object.keys(dailyMap).sort();
  const points = days.map(d => ({
    label: d.slice(5), value: Math.round(dailyMap[d] * 100) / 100
  }));

  // 趋势判断
  let trend = '平稳';
  if (points.length >= 3) {
    const first3 = points.slice(0, 3).reduce((s, p) => s + p.value, 0) / 3;
    const last3 = points.slice(-3).reduce((s, p) => s + p.value, 0) / 3;
    if (last3 > first3 * 1.1) trend = '上升';
    else if (last3 < first3 * 0.9) trend = '下降';
  }

  return {
    success: true,
    data: {
      type: 'trend',
      points,
      trend,
      text: '最近 ' + points.length + ' 天每日' + numCol.label + '趋势：' + trend
    }
  };
}

// ============ trendAnalysis — 趋势分析 ============

async function trendAnalysis(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const columns = d.columns || [];
    const days = d.days || 30;

    const res = await db.collection('tabular_records')
      .where({ tableId, isDeleted: false })
      .orderBy('createdAt', 'desc')
      .limit(500)
      .get();
    const records = res.data;
    if (!records.length) return { success: true, data: { trends: [], advice: '暂无足够数据进行分析。' } };

    const numCols = columns.filter(c => c.type === 'number');
    const trends = [];

    for (const col of numCols) {
      const dailyMap = {};
      records.forEach(r => {
        const d = r.data && (r.data.date || r.createdAt);
        const day = String(d).slice(0, 10);
        if (!dailyMap[day]) dailyMap[day] = { sum: 0, count: 0 };
        if (r.data && r.data[col.key]) {
          dailyMap[day].sum += parseFloat(r.data[col.key]) || 0;
          dailyMap[day].count++;
        }
      });

      const daysList = Object.keys(dailyMap).sort();
      if (daysList.length < 3) continue;

      const points = daysList.map(d => ({
        label: d.slice(5),
        value: Math.round(dailyMap[d].sum * 100) / 100
      }));

      const firstHalf = points.slice(0, Math.floor(points.length / 2));
      const secondHalf = points.slice(Math.floor(points.length / 2));
      const avg1 = firstHalf.reduce((s, p) => s + p.value, 0) / firstHalf.length;
      const avg2 = secondHalf.reduce((s, p) => s + p.value, 0) / secondHalf.length;
      const change = avg1 > 0 ? Math.round((avg2 - avg1) / avg1 * 10000) / 100 : 0;

      trends.push({
        column: col.label,
        unit: col.unit || '',
        points,
        avgFirst: +avg1.toFixed(2),
        avgSecond: +avg2.toFixed(2),
        changePercent: change,
        direction: change > 5 ? 'up' : change < -5 ? 'down' : 'stable'
      });
    }

    // 生成建议
    let advice = '';
    trends.forEach(t => {
      if (t.direction === 'up') {
        advice += '「' + t.column + '」呈上升趋势（+' + t.changePercent + '%），近期增长较快。\n';
      } else if (t.direction === 'down') {
        advice += '「' + t.column + '」呈下降趋势（' + t.changePercent + '%），持续走低。\n';
      } else {
        advice += '「' + t.column + '」趋于平稳。\n';
      }
    });
    if (!advice) advice = '数据量太少，建议持续记录以获取有意义的分析。';

    return { success: true, data: { trends, advice: advice.trim() } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ anomalyDetection — 异常检测 ============

async function anomalyDetection(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const columns = d.columns || [];

    const res = await db.collection('tabular_records')
      .where({ tableId, isDeleted: false })
      .orderBy('createdAt', 'desc')
      .limit(500)
      .get();
    const records = res.data;
    if (!records.length) return { success: true, data: { anomalies: [], text: '暂无异常数据。' } };

    const numCols = columns.filter(c => c.type === 'number');
    const anomalies = [];
    const recentAnomalies = [];

    for (const col of numCols) {
      const values = records
        .map(r => ({ record: r, val: parseFloat((r.data && r.data[col.key]) || 0) }))
        .filter(v => v.val > 0);

      if (values.length < 5) continue;

      const sum = values.reduce((s, v) => s + v.val, 0);
      const mean = sum / values.length;
      const variance = values.reduce((s, v) => s + Math.pow(v.val - mean, 2), 0) / values.length;
      const stdDev = Math.sqrt(variance);
      const threshold = mean + 2.5 * stdDev;

      values.forEach(v => {
        const z = stdDev > 0 ? (v.val - mean) / stdDev : 0;
        if (Math.abs(z) > 2) {
          const date = v.record.data && (v.record.data.date || v.record.createdAt);
          anomalies.push({
            recordId: v.record._id,
            column: col.label,
            value: v.val,
            unit: col.unit || '',
            mean: +mean.toFixed(2),
            zScore: +z.toFixed(2),
            date: String(date).slice(0, 10),
            type: z > 0 ? '高异常' : '低异常'
          });
        }
      });
    }

    // 取最近的异常
    anomalies.sort((a, b) => b.date.localeCompare(a.date));
    const topAnomalies = anomalies.slice(0, 10);

    let text = '';
    if (topAnomalies.length === 0) {
      text = '未检测到异常数据。你的数据分布正常。';
    } else {
      text = '检测到 ' + topAnomalies.length + ' 条异常数据：\n';
      topAnomalies.slice(0, 5).forEach((a, i) => {
        text += (i + 1) + '. ' + a.date + ' 「' + a.column + '」' + a.value + (a.unit || '') +
          ' (' + a.type + '，偏离均值 ' + a.mean + ')\n';
      });
    }

    return { success: true, data: { anomalies: topAnomalies, text: text.trim() } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ generateAdvice — AI 建议生成 ============

async function generateAdvice(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const template = d.template || 'blank';
    const columns = d.columns || [];

    const res = await db.collection('tabular_records')
      .where({ tableId, isDeleted: false })
      .orderBy('createdAt', 'desc')
      .limit(500)
      .get();
    const records = res.data;

    // 基于模板的预设建议
    const adviceMap = {
      bookkeeping: [
        '建议设置月度预算，控制不必要支出。',
        '尝试用"52周存钱法"，每周递增存款。',
        '外卖支出超过餐饮 30% 时，建议多做饭。',
        '定期回顾月度账单，找出可以优化的开支类别。'
      ],
      health: [
        '保持每周 3 次以上的运动习惯。',
        '每天 7-8 小时睡眠是最佳范围。',
        '建议每周固定时间测量体重，减少浮动干扰。',
        '尝试记录饮食结构，配合运动数据更全面。'
      ],
      study: [
        '番茄工作法（25分钟学习+5分钟休息）能提高效率。',
        '每日持续学习比突击式学习效果更好。',
        '建议每周回顾学习笔记，遗忘曲线需要对抗。',
        '尝试不同科目交叉学习，避免疲劳。'
      ],
      inventory: [
        '库存总价值过高时，建议盘点滞销品。',
        '保持安全库存量，避免断货或积压。',
        '定期分析进销差，找出利润最高的单品。',
        '可以用ABC分类法管理库存，区分重点和非重点。'
      ],
      blank: [
        '建议使用模板来获得更精准的AI分析。',
        '持续记录数据，积累越多分析越准。',
        '可以尝试设置目标来追踪进度。'
      ]
    };

    const advices = adviceMap[template] || adviceMap.blank;

    // 根据数值添加动态建议
    const numCols = columns.filter(c => c.type === 'number');
    let dynamicAdvice = [];

    for (const col of numCols) {
      const vals = records
        .map(r => parseFloat((r.data && r.data[col.key]) || 0))
        .filter(v => v > 0);
      if (vals.length < 3) continue;

      const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
      const recent = vals.slice(0, Math.ceil(vals.length / 3));
      const recentAvg = recent.reduce((s, v) => s + v, 0) / recent.length;

      if (recentAvg > avg * 1.2) {
        dynamicAdvice.push('近期「' + col.label + '」平均值' + recentAvg.toFixed(1) + '高于总体平均' + avg.toFixed(1) + '，注意变化趋势。');
      }
    }

    const allAdvice = [...dynamicAdvice, ...advices].slice(0, 5);

    return {
      success: true,
      data: {
        type: 'advice',
        items: allAdvice,
        text: '💡 ' + allAdvice.join('\n')
      }
    };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 主入口 ============

const handlers = { parseInput, nlQuery, trendAnalysis, anomalyDetection, generateAdvice };

exports.main = async (event, context) => {
  const type = event.type;
  if (handlers[type]) {
    return await handlers[type](event);
  }
  return { success: false, errMsg: 'Unknown type: ' + type };
};
