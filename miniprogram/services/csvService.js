// CSV 导入导出服务

/**
 * 将记录数组导出为 CSV 字符串
 * @param {Array} records - 记录数组，每条记录有 data 字段
 * @param {Array} columns - 列定义
 */
function recordsToCSV(records, columns) {
  if (!columns || !columns.length) return '';

  var header = columns.map(function (c) { return escapeCSV(c.label); }).join(',');
  var lines = [header];

  records.forEach(function (record) {
    var row = columns.map(function (col) {
      var val = record.data && record.data[col.key] !== undefined ? record.data[col.key] : '';
      if (col.type === 'date') val = formatExportDate(val);
      return escapeCSV(String(val));
    });
    lines.push(row.join(','));
  });

  return lines.join('\n');
}

function escapeCSV(value) {
  if (value.indexOf(',') >= 0 || value.indexOf('"') >= 0 || value.indexOf('\n') >= 0) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

function formatExportDate(val) {
  if (!val) return '';
  var m = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '/' + m[2] + '/' + m[3];
  return val;
}

/**
 * 导出 CSV 到临时文件并打开分享
 */
function exportCSVFile(fileName, csvContent) {
  return new Promise(function (resolve, reject) {
    var fs = wx.getFileSystemManager();
    var filePath = wx.env.USER_DATA_PATH + '/' + fileName + '_' + Date.now() + '.csv';

    fs.writeFile({
      filePath: filePath,
      data: csvContent,
      encoding: 'utf8',
      success: function () {
        wx.openDocument({
          filePath: filePath,
          fileType: 'csv',
          showMenu: true,
          success: function () {
            resolve(filePath);
          },
          fail: function (err) {
            // fallback: 复制到剪贴板
            wx.setClipboardData({
              data: csvContent,
              success: function () {
                wx.showToast({ title: 'CSV 已复制到剪贴板', icon: 'none', duration: 2500 });
                resolve('clipboard');
              },
              fail: reject
            });
          }
        });
      },
      fail: reject
    });
  });
}

/**
 * 解析 CSV 字符串为记录数据
 * 返回 { headers: [], rows: [] }
 */
function parseCSV(text) {
  if (!text || !text.trim()) return { headers: [], rows: [] };

  var lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  var result = { headers: [], rows: [] };

  if (lines.length === 0) return result;

  result.headers = parseCSVLine(lines[0]);

  for (var i = 1; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;
    var values = parseCSVLine(line);
    var row = {};
    for (var j = 0; j < result.headers.length; j++) {
      row[result.headers[j]] = values[j] || '';
    }
    result.rows.push(row);
  }

  return result;
}

function parseCSVLine(line) {
  var result = [];
  var current = '';
  var inQuotes = false;

  for (var i = 0; i < line.length; i++) {
    var ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * 将解析的 CSV 数据映射到表格列定义
 */
function mapCSVToColumns(parsedCSV, columns) {
  var headerMap = {};
  parsedCSV.headers.forEach(function (h, i) {
    headerMap[h] = i;
  });

  return parsedCSV.rows.map(function (row) {
    var data = {};
    columns.forEach(function (col) {
      // 尝试匹配列 label 或 key
      var csvVal = row[col.label] !== undefined ? row[col.label] :
                   row[col.key] !== undefined ? row[col.key] : '';
      if (csvVal === undefined || csvVal === null) csvVal = '';
      data[col.key] = csvVal;
    });
    return data;
  });
}

module.exports = {
  recordsToCSV: recordsToCSV,
  exportCSVFile: exportCSVFile,
  parseCSV: parseCSV,
  mapCSVToColumns: mapCSVToColumns
};
