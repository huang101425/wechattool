const cloud = require("wx-server-sdk");
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

function now() {
  return new Date().toISOString();
}

// 懒创建集合
async function ensureCollection(name) {
  try {
    await db.createCollection(name);
  } catch (e) {
    // 集合已存在，忽略
  }
}

// ============ Table CRUD ============

const getTableList = async () => {
  try {
    const wxContext = cloud.getWXContext();
    const res = await db.collection("tabular_tables")
      .where({ _openid: wxContext.OPENID, isDeleted: false, isArchived: false })
      .orderBy("updatedAt", "desc")
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const getArchivedTables = async () => {
  try {
    const wxContext = cloud.getWXContext();
    const res = await db.collection("tabular_tables")
      .where({ _openid: wxContext.OPENID, isDeleted: false, isArchived: true })
      .orderBy("updatedAt", "desc")
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const createTable = async (event) => {
  try {
    await ensureCollection("tabular_tables");
    const wxContext = cloud.getWXContext();
    var d = event.data || event;
    var tableName = d.name || "未命名表格";
    var template = d.template || "blank";
    var icon = d.icon || "📋";
    var columns = d.columns || [
      { key: "date", label: "日期", type: "date", required: true },
      { key: "field1", label: "字段1", type: "text" },
      { key: "field2", label: "字段2", type: "text" },
      { key: "field3", label: "字段3", type: "text" }
    ];
    var viewMode = d.viewMode || "table";
    var sortField = d.sortField || "createdAt";
    var sortOrder = d.sortOrder || "desc";
    var statsConfig = d.statsConfig || [];
    var ts = now();
    var res = await db.collection("tabular_tables").add({
      data: {
        _openid: wxContext.OPENID,
        name: tableName,
        template: template,
        icon: icon,
        columns: columns,
        viewMode: viewMode,
        sortField: sortField,
        sortOrder: sortOrder,
        statsConfig: statsConfig,
        recordCount: 0,
        isDeleted: false,
        isArchived: false,
        createdAt: ts,
        updatedAt: ts
      }
    });
    return { success: true, data: { _id: res._id, name: tableName, template: template, icon: icon, columns: columns, viewMode: viewMode, sortField: sortField, sortOrder: sortOrder, statsConfig: statsConfig, recordCount: 0, isDeleted: false, isArchived: false, createdAt: ts, updatedAt: ts } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const updateTable = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    var updates = d.updates || {};
    var setData = { updatedAt: now() };
    if (updates.name !== undefined) setData.name = updates.name;
    if (updates.columns !== undefined) setData.columns = updates.columns;
    if (updates.isDeleted !== undefined) setData.isDeleted = updates.isDeleted;
    if (updates.isArchived !== undefined) setData.isArchived = updates.isArchived;
    if (updates.icon !== undefined) setData.icon = updates.icon;
    if (updates.viewMode !== undefined) setData.viewMode = updates.viewMode;
    if (updates.sortField !== undefined) setData.sortField = updates.sortField;
    if (updates.sortOrder !== undefined) setData.sortOrder = updates.sortOrder;
    if (updates.statsConfig !== undefined) setData.statsConfig = updates.statsConfig;
    await db.collection("tabular_tables").doc(tableId).update({ data: setData });
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const deleteTable = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    await db.collection("tabular_tables").doc(tableId).update({
      data: { isDeleted: true, updatedAt: now() }
    });
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

// --- Record CRUD ---

const getRecords = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    const res = await db.collection("tabular_records")
      .where({ tableId: tableId, isDeleted: false })
      .orderBy("createdAt", "desc")
      .limit(500)
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const addRecord = async (event) => {
  try {
    await ensureCollection("tabular_records");
    const wxContext = cloud.getWXContext();
    var d = event.data || event;
    var tableId = d.tableId;
    var recordData = d.data || {};
    var ts = now();
    var res = await db.collection("tabular_records").add({
      data: {
        _openid: wxContext.OPENID,
        tableId: tableId,
        data: recordData,
        isDeleted: false,
        deletedAt: null,
        createdAt: ts,
        updatedAt: ts,
        version: 1
      }
    });
    // 更新表格 recordCount
    try {
      await db.collection("tabular_tables").doc(tableId).update({
        data: { recordCount: db.command.inc(1), updatedAt: ts }
      });
    } catch (e) { /* 非关键 */ }
    return { success: true, data: { _id: res._id, tableId: tableId, data: recordData, isDeleted: false, createdAt: ts, updatedAt: ts, version: 1 } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const updateRecord = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    var recordId = d.recordId;
    var recordData = d.data || {};
    var ts = now();
    await db.collection("tabular_records").doc(recordId).update({
      data: { data: recordData, updatedAt: ts, version: db.command.inc(1) }
    });
    // 更新表时间
    try {
      await db.collection("tabular_tables").doc(tableId).update({
        data: { updatedAt: ts }
      });
    } catch (e) { /* 非关键 */ }
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const deleteRecord = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    var recordId = d.recordId;
    var ts = now();
    await db.collection("tabular_records").doc(recordId).update({
      data: { isDeleted: true, deletedAt: ts, updatedAt: ts }
    });
    // 递减 recordCount
    try {
      await db.collection("tabular_tables").doc(tableId).update({
        data: { recordCount: db.command.inc(-1), updatedAt: ts }
      });
    } catch (e) { /* 非关键 */ }
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const syncRecords = async (event) => {
  try {
    var d = event.data || event;
    var operations = d.operations || [];
    var results = [];
    for (var i = 0; i < operations.length; i++) {
      var op = operations[i];
      var res = { id: op.id, success: false };
      try {
        if (op.action === "addRecord") {
          var addRes = await addRecord({ data: { tableId: op.tableId, data: op.payload } });
          res.success = addRes.success;
          res.data = addRes.data;
        } else if (op.action === "updateRecord") {
          var updateRes = await updateRecord({ data: { tableId: op.tableId, recordId: op.payload._id, data: op.payload.data } });
          res.success = updateRes.success;
        } else if (op.action === "deleteRecord") {
          var delRes = await deleteRecord({ data: { tableId: op.tableId, recordId: op.payload.recordId } });
          res.success = delRes.success;
        } else if (op.action === "createTable") {
          var ctRes = await createTable({ data: op.payload });
          res.success = ctRes.success;
          res.data = ctRes.data;
        } else if (op.action === "updateTable") {
          var utRes = await updateTable({ data: { tableId: op.tableId, updates: op.payload } });
          res.success = utRes.success;
        } else if (op.action === "deleteTable") {
          var dtRes = await deleteTable({ data: { tableId: op.tableId } });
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
};

// ============ 回收站/Restore/Purge ============

const getDeletedTables = async () => {
  try {
    const wxContext = cloud.getWXContext();
    const res = await db.collection("tabular_tables")
      .where({ _openid: wxContext.OPENID, isDeleted: true })
      .orderBy("updatedAt", "desc")
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const getDeletedRecords = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    const res = await db.collection("tabular_records")
      .where({ tableId: tableId, isDeleted: true })
      .orderBy("deletedAt", "desc")
      .limit(500)
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const restoreTable = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    var ts = now();
    await db.collection("tabular_tables").doc(tableId).update({
      data: { isDeleted: false, updatedAt: ts }
    });
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const restoreRecord = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    var recordId = d.recordId;
    var ts = now();
    await db.collection("tabular_records").doc(recordId).update({
      data: { isDeleted: false, deletedAt: null, updatedAt: ts }
    });
    try {
      await db.collection("tabular_tables").doc(tableId).update({
        data: { recordCount: db.command.inc(1), updatedAt: ts }
      });
    } catch (e) { /* 非关键 */ }
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const purgeTable = async (event) => {
  try {
    var d = event.data || event;
    var tableId = d.tableId;
    await db.collection("tabular_tables").doc(tableId).remove();
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const purgeRecord = async (event) => {
  try {
    var d = event.data || event;
    var recordId = d.recordId;
    await db.collection("tabular_records").doc(recordId).remove();
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

const batchAddRecords = async (event) => {
  try {
    await ensureCollection("tabular_records");
    const wxContext = cloud.getWXContext();
    var d = event.data || event;
    var tableId = d.tableId;
    var records = d.records || [];
    var count = 0;

    for (var i = 0; i < records.length; i++) {
      var ts = now();
      await db.collection("tabular_records").add({
        data: {
          _openid: wxContext.OPENID,
          tableId: tableId,
          data: records[i],
          isDeleted: false,
          deletedAt: null,
          createdAt: ts,
          updatedAt: ts,
          version: 1
        }
      });
      count++;
    }

    if (count > 0) {
      try {
        var updateTs = now();
        await db.collection("tabular_tables").doc(tableId).update({
          data: { recordCount: db.command.inc(count), updatedAt: updateTs }
        });
      } catch (e) { /* 非关键 */ }
    }

    return { success: true, data: { imported: count } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

// ============ Cleanup Service（定时清理超 30 天软删除数据）============

const purgeExpiredRecords = async () => {
  try {
    var thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    // 物理删除超 30 天的软删除记录
    var expiredRecords = await db.collection("tabular_records")
      .where({ isDeleted: true, deletedAt: db.command.lte(thirtyDaysAgo) })
      .get();
    var deletedCount = 0;
    for (var i = 0; i < expiredRecords.data.length; i++) {
      try {
        await db.collection("tabular_records").doc(expiredRecords.data[i]._id).remove();
        deletedCount++;
      } catch (e) { /* skip */ }
    }
    // 物理删除超 30 天的软删除表格
    var expiredTables = await db.collection("tabular_tables")
      .where({ isDeleted: true, updatedAt: db.command.lte(thirtyDaysAgo) })
      .get();
    var deletedTableCount = 0;
    for (var j = 0; j < expiredTables.data.length; j++) {
      try {
        await db.collection("tabular_tables").doc(expiredTables.data[j]._id).remove();
        deletedTableCount++;
      } catch (e) { /* skip */ }
    }
    return { success: true, data: { purgedRecords: deletedCount, purgedTables: deletedTableCount } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
};

// ============ 主入口 ============

exports.main = async (event, context) => {
  var type = event.type;
  switch (type) {
    // Tabular - Table
    case "getTableList":
      return await getTableList();
    case "getArchivedTables":
      return await getArchivedTables();
    case "createTable":
      return await createTable(event);
    case "updateTable":
      return await updateTable(event);
    case "deleteTable":
      return await deleteTable(event);
    case "getDeletedTables":
      return await getDeletedTables();
    case "restoreTable":
      return await restoreTable(event);
    case "purgeTable":
      return await purgeTable(event);

    // Tabular - Records
    case "getRecords":
      return await getRecords(event);
    case "addRecord":
      return await addRecord(event);
    case "updateRecord":
      return await updateRecord(event);
    case "deleteRecord":
      return await deleteRecord(event);
    case "syncRecords":
      return await syncRecords(event);
    case "getDeletedRecords":
      return await getDeletedRecords(event);
    case "restoreRecord":
      return await restoreRecord(event);
    case "purgeRecord":
      return await purgeRecord(event);
    case "batchAddRecords":
      return await batchAddRecords(event);

    // Cleanup
    case "purgeExpiredRecords":
      return await purgeExpiredRecords();
  }
};
