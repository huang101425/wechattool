// exportService — CSV / Excel 数据导出
const { db } = require("../common/db");
const { getOpenId } = require("../common/auth");

// ============ CSV 导出 ============

function escapeCSV(val) {
  if (val === null || val === undefined) return "";
  var s = String(val);
  if (s.includes(",") || s.includes("\"") || s.includes("\n")) {
    return "\"" + s.replace(/"/g, "\"\"") + "\"";
  }
  return s;
}

function recordsToCSV(records, columns) {
  var headers = columns.map(function (c) { return c.label || c.key; });
  var lines = [headers.map(escapeCSV).join(",")];

  for (var i = 0; i < records.length; i++) {
    var row = [];
    for (var j = 0; j < columns.length; j++) {
      var key = columns[j].key;
      row.push(escapeCSV(records[i].data ? records[i].data[key] : records[i][key]));
    }
    lines.push(row.join(","));
  }
  return lines.join("\n");
}

async function toCSV(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const openid = getOpenId();

    // 获取表格信息
    const table = await db.collection("tabular_tables").doc(tableId).get();
    if (!table.data) {
      return { success: false, errMsg: "Table not found" };
    }
    const columns = table.data.columns || [];

    // 获取所有记录
    const records = await db.collection("tabular_records")
      .where({ tableId, isDeleted: false })
      .orderBy("createdAt", "desc")
      .limit(500)
      .get();

    const csvContent = recordsToCSV(records.data, columns);
    const fileName = (table.data.name || "export") + ".csv";

    return { success: true, data: { fileName, content: csvContent, count: records.data.length } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ Excel 导出（预留）============

async function toExcel(event) {
  try {
    // TODO: 使用 node-xlsx 生成 Excel
    return { success: true, data: { message: "Excel export not yet implemented" } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 主入口 ============

const handlers = { toCSV, toExcel };

exports.main = async (event, context) => {
  const type = event.type;
  if (handlers[type]) {
    return await handlers[type](event);
  }
  return { success: false, errMsg: "Unknown type: " + type };
};
