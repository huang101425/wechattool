// Excel (xlsx) 导出服务
// 使用小程序端简单方案：生成制表符分隔的文本 + CSV 兼容 Excel 打开
// 云函数端可使用 node-xlsx 生成真正的 .xlsx 文件

var csvService = require('./csvService');

/**
 * 将记录导出为 Excel-compatible CSV (BOM + UTF-8)
 * Excel 直接打开时能正确识别 UTF-8 编码
 */
function recordsToExcel(records, columns, tableName) {
  // BOM for UTF-8 Excel compatibility
  var BOM = '\uFEFF';

  // 表头
  var headers = columns.map(function (col) { return col.label || col.key; });
  var headerLine = headers.join('\t');

  // 数据行（用制表符更兼容 Excel）
  var rowLines = records.map(function (record) {
    if (!record.data) return '';
    return columns.map(function (col) {
      var val = record.data[col.key];
      if (val === null || val === undefined) return '';
      var str = String(val);
      // 转义制表符和换行符
      return str.replace(/\t/g, ' ').replace(/\n/g, ' ');
    }).join('\t');
  });

  return BOM + headerLine + '\n' + rowLines.join('\n');
}

/**
 * 导出 Excel 文件到本地
 * 使用 wx.getFileSystemManager 写入临时文件
 */
function exportExcelFile(fileName, content) {
  return new Promise(function (resolve, reject) {
    try {
      var fs = wx.getFileSystemManager();
      var filePath = wx.env.USER_DATA_PATH + '/' + fileName + '.xls';

      fs.writeFile({
        filePath: filePath,
        data: content,
        encoding: 'utf8',
        success: function () {
          // 分享/保存文件
          wx.shareFileMessage({
            filePath: filePath,
            fileName: fileName + '.xls',
            success: function () {
              resolve({ shared: true });
            },
            fail: function () {
              // 分享失败则保存逻辑
              wx.showModal({
                title: '导出完成',
                content: '文件已生成：' + fileName + '.xls\n可以在聊天中选择此文件发送。',
                showCancel: false
              });
              resolve({ shared: false, path: filePath });
            }
          });
        },
        fail: function (err) {
          reject(err);
        }
      });
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * 生成分享卡片内容（用于 Canvas 绘制）
 */
function generateShareCardData(tableName, records, columns) {
  var totalRecords = records.length;
  var summaryText = '';

  // 查找数值列做简单统计
  var numCol = null;
  for (var i = 0; i < columns.length; i++) {
    if (columns[i].type === 'number') { numCol = columns[i]; break; }
  }

  if (numCol) {
    var sum = 0;
    var count = 0;
    records.forEach(function (r) {
      if (r.data && r.data[numCol.key] !== undefined) {
        var v = parseFloat(r.data[numCol.key]);
        if (!isNaN(v)) { sum += v; count++; }
      }
    });
    if (count > 0) {
      var avg = Math.round(sum / count * 100) / 100;
      var unit = numCol.unit ? ' ' + numCol.unit : '';
      summaryText = '合计: ' + Math.round(sum * 100) / 100 + unit + '  ·  平均: ' + avg + unit;
    }
  }

  return {
    title: tableName,
    records: totalRecords,
    summary: summaryText,
    columns: columns.length,
    date: new Date().toISOString().slice(0, 10)
  };
}

module.exports = {
  recordsToExcel: recordsToExcel,
  exportExcelFile: exportExcelFile,
  generateShareCardData: generateShareCardData
};
