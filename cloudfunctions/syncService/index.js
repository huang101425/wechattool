// syncService — 批量同步 + 冲突解决
const { db, now, ensureCollection } = require("../common/db");
const { getOpenId } = require("../common/auth");

// ============ 批量操作（推送到云端）============

async function pushChanges(event) {
  try {
    const d = event.data || event;
    const operations = d.operations || [];
    const results = [];

    for (const op of operations) {
      let res = { id: op.id, success: false };
      try {
        if (op.action === "addRecord") {
          const addRes = await addRecord({ data: { tableId: op.tableId, data: op.payload } });
          res.success = addRes.success;
          res.data = addRes.data;
        } else if (op.action === "updateRecord") {
          const updateRes = await updateRecord({ data: { tableId: op.tableId, recordId: op.payload._id, data: op.payload.data } });
          res.success = updateRes.success;
        } else if (op.action === "deleteRecord") {
          const delRes = await deleteRecord({ data: { tableId: op.tableId, recordId: op.payload.recordId } });
          res.success = delRes.success;
        } else if (op.action === "createTable") {
          const ctRes = await createTable({ data: op.payload });
          res.success = ctRes.success;
          res.data = ctRes.data;
        } else if (op.action === "updateTable") {
          const utRes = await updateTable({ data: { tableId: op.tableId, updates: op.payload } });
          res.success = utRes.success;
        } else if (op.action === "deleteTable") {
          const dtRes = await deleteTable({ data: { tableId: op.tableId } });
          res.success = dtRes.success;
        }
      } catch (e) {
        res.error = e.message;
      }
      results.push(res);
    }
    return { success: true, data: results };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 冲突解决 ============

async function resolveConflict(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const recordId = d.recordId;
    const localVersion = d.localVersion || 0;
    const strategy = d.strategy || "server-wins"; // server-wins | client-wins | merge

    const serverRecord = await db.collection("tabular_records").doc(recordId).get();
    if (!serverRecord.data) {
      return { success: false, errMsg: "Record not found" };
    }

    const serverVersion = serverRecord.data.version || 0;

    if (strategy === "client-wins") {
      const ts = now();
      await db.collection("tabular_records").doc(recordId).update({
        data: { data: d.clientData, updatedAt: ts, version: db.command.inc(1) }
      });
      return { success: true, resolved: "client", version: serverVersion + 1 };
    }

    if (strategy === "merge" && d.clientData) {
      // 简单合并：服务器数据为基础，客户端覆盖非空字段
      const merged = Object.assign({}, serverRecord.data.data, d.clientData);
      const ts = now();
      await db.collection("tabular_records").doc(recordId).update({
        data: { data: merged, updatedAt: ts, version: db.command.inc(1) }
      });
      return { success: true, resolved: "merged", version: serverVersion + 1 };
    }

    // server-wins：直接返回服务器版本
    return { success: true, resolved: "server", version: serverVersion };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 拉取变更（增量）============

async function pullChanges(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const since = d.since; // ISO时间戳，拉取此时间之后变更的记录

    let query = { tableId };
    if (since) {
      query.updatedAt = db.command.gte(since);
    }

    const res = await db.collection("tabular_records")
      .where(query)
      .orderBy("updatedAt", "desc")
      .limit(500)
      .get();

    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 从 tableService/recordService 导入的内部函数 ============

async function addRecord(params) {
  var d = params.data || params;
  var tableId = d.tableId;
  var recordData = d.data || {};
  var ts = now();
  await ensureCollection("tabular_records");
  var openid = getOpenId();
  var res = await db.collection("tabular_records").add({
    data: {
      _openid: openid, tableId, data: recordData,
      isDeleted: false, deletedAt: null,
      createdAt: ts, updatedAt: ts, version: 1
    }
  });
  try {
    await db.collection("tabular_tables").doc(tableId).update({
      data: { recordCount: db.command.inc(1), updatedAt: ts }
    });
  } catch (e) { /* 非关键 */ }
  return { success: true, data: { _id: res._id, tableId, data: recordData,
    isDeleted: false, createdAt: ts, updatedAt: ts, version: 1 } };
}

async function updateRecord(params) {
  var d = params.data || params;
  var tableId = d.tableId;
  var recordId = d.recordId;
  var recordData = d.data || {};
  var ts = now();
  await db.collection("tabular_records").doc(recordId).update({
    data: { data: recordData, updatedAt: ts, version: db.command.inc(1) }
  });
  try {
    await db.collection("tabular_tables").doc(tableId).update({
      data: { updatedAt: ts }
    });
  } catch (e) { /* 非关键 */ }
  return { success: true };
}

async function deleteRecord(params) {
  var d = params.data || params;
  var tableId = d.tableId;
  var recordId = d.recordId;
  var ts = now();
  await db.collection("tabular_records").doc(recordId).update({
    data: { isDeleted: true, deletedAt: ts, updatedAt: ts }
  });
  try {
    await db.collection("tabular_tables").doc(tableId).update({
      data: { recordCount: db.command.inc(-1), updatedAt: ts }
    });
  } catch (e) { /* 非关键 */ }
  return { success: true };
}

async function createTable(params) {
  var d = params.data || params;
  var openid = getOpenId();
  await ensureCollection("tabular_tables");
  var tableName = d.name || "未命名表格";
  var template = d.template || "blank";
  var icon = d.icon || "📋";
  var columns = d.columns || [
    { key: "date", label: "日期", type: "date", required: true },
    { key: "field1", label: "字段1", type: "text" },
    { key: "field2", label: "字段2", type: "text" },
    { key: "field3", label: "字段3", type: "text" }
  ];
  var ts = now();
  var res = await db.collection("tabular_tables").add({
    data: {
      _openid: openid, name: tableName, template, icon, columns,
      viewMode: "table", sortField: "createdAt", sortOrder: "desc", statsConfig: [],
      recordCount: 0, isDeleted: false, isArchived: false,
      createdAt: ts, updatedAt: ts
    }
  });
  return { success: true, data: { _id: res._id, name: tableName, template, icon, columns,
    viewMode: "table", sortField: "createdAt", sortOrder: "desc", statsConfig: [],
    recordCount: 0, isDeleted: false, isArchived: false, createdAt: ts, updatedAt: ts } };
}

async function updateTable(params) {
  var d = params.data || params;
  var tableId = d.tableId;
  var updates = d.updates || {};
  var setData = { updatedAt: now() };
  if (updates.name !== undefined) setData.name = updates.name;
  if (updates.columns !== undefined) setData.columns = updates.columns;
  if (updates.isDeleted !== undefined) setData.isDeleted = updates.isDeleted;
  if (updates.isArchived !== undefined) setData.isArchived = updates.isArchived;
  await db.collection("tabular_tables").doc(tableId).update({ data: setData });
  return { success: true };
}

async function deleteTable(params) {
  var d = params.data || params;
  var tableId = d.tableId;
  await db.collection("tabular_tables").doc(tableId).update({
    data: { isDeleted: true, updatedAt: now() }
  });
  return { success: true };
}

// ============ 主入口 ============

const handlers = { pushChanges, pullChanges, resolveConflict };

exports.main = async (event, context) => {
  const type = event.type;
  if (handlers[type]) {
    return await handlers[type](event);
  }
  return { success: false, errMsg: "Unknown type: " + type };
};
