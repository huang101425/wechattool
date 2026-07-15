// AI 服务 — 封装 AI 云函数调用 + 本地 NLP 兜底

var cloudService = require('./cloudService');

// ============ 本地 NLP 解析（离线可用） ============

function parseInputLocally(text, columns) {
  var parsed = {};
  if (!text || !text.trim()) return parsed;

  // 日期提取
  var dateCol = null;
  for (var i = 0; i < columns.length; i++) {
    if (columns[i].type === 'date') { dateCol = columns[i]; break; }
  }
  if (dateCol) {
    var dateMatch = text.match(/(\d{4}-\d{1,2}-\d{1,2})/);
    if (dateMatch) {
      parsed[dateCol.key] = dateMatch[1];
    } else {
      var now = new Date();
      parsed[dateCol.key] = now.getFullYear() + '-' +
        ('0' + (now.getMonth() + 1)).slice(-2) + '-' +
        ('0' + now.getDate()).slice(-2);
    }
  }

  // 数字提取
  var numCols = columns.filter(function (c) { return c.type === 'number'; });
  var numMatches = text.match(/[\d.]+/g);
  if (numMatches && numCols.length > 0) {
    for (var j = 0; j < Math.min(numCols.length, numMatches.length); j++) {
      parsed[numCols[j].key] = parseFloat(numMatches[j]);
    }
  }

  // 标签提取
  var tagCols = columns.filter(function (c) { return c.type === 'tag' && c.options; });
  for (var k = 0; k < tagCols.length; k++) {
    var col = tagCols[k];
    var found = false;
    for (var m = 0; m < (col.options || []).length; m++) {
      if (text.indexOf(col.options[m]) >= 0) {
        parsed[col.key] = col.options[m];
        found = true;
        break;
      }
    }
    if (!found && col.options && col.options.length > 0) {
      parsed[col.key] = col.options[0];
    }
  }

  // 文本列提取
  var textCols = columns.filter(function (c) { return c.type === 'text' && parsed[c.key] === undefined; });
  if (textCols.length > 0) {
    var remaining = text;
    var vals = Object.values(parsed);
    for (var n = 0; n < vals.length; n++) {
      remaining = remaining.replace(String(vals[n]), '').trim();
    }
    remaining = remaining.replace(/[\d.]+/g, '').trim();
    if (remaining) {
      parsed[textCols[0].key] = remaining;
    }
  }

  return parsed;
}

// ============ 云端 AI 调用 ============

function callAI(type, data) {
  return cloudService.callAIService(type, data);
}

function parseInput(text, columns) {
  return callAI('parseInput', { text: text, columns: columns }).then(function (result) {
    if (result.success !== false && result.data) {
      return result.data.parsed;
    }
    // 降级：本地解析
    return parseInputLocally(text, columns);
  }).catch(function () {
    return parseInputLocally(text, columns);
  });
}

function nlQuery(question, tableId, columns) {
  return callAI('nlQuery', { question: question, tableId: tableId, columns: columns });
}

function trendAnalysis(tableId, columns, days) {
  return callAI('trendAnalysis', { tableId: tableId, columns: columns, days: days || 30 });
}

function anomalyDetection(tableId, columns) {
  return callAI('anomalyDetection', { tableId: tableId, columns: columns });
}

function generateAdvice(tableId, template, columns) {
  return callAI('generateAdvice', { tableId: tableId, template: template, columns: columns });
}

// ============ 快捷入口（返回 Promise） ============

function quickParse(text, columns) {
  return parseInput(text, columns);
}

function quickQuery(question, tableId, columns) {
  return nlQuery(question, tableId, columns);
}

module.exports = {
  parseInputLocally: parseInputLocally,
  parseInput: parseInput,
  nlQuery: nlQuery,
  trendAnalysis: trendAnalysis,
  anomalyDetection: anomalyDetection,
  generateAdvice: generateAdvice,
  quickParse: quickParse,
  quickQuery: quickQuery
};
