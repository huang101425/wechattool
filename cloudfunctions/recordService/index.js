// recordService — 记录 CRUD + 批量操作 + 回收站
const { db, now, ensureCollection } = require("../common/db");
const { getOpenId } = require("../common/auth");

// ============ 辅助函数 ============

async function incrTableCount(tableId, delta, ts) {
  try {
    await db.collection("tabular_tables").doc(tableId).update({
      data: { recordCount: db.command.inc(delta), updatedAt: ts }
    });
  } catch (e) { /* 非关键 */ }
}

async function touchTable(tableId, ts) {
  try {
    await db.collection("tabular_tables").doc(tableId).update({
      data: { updatedAt: ts }
    });
  } catch (e) { /* 非关键 */ }
}

// ============ Record CRUD ============

async function getList(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const res = await db.collection("tabular_records")
      .where({ tableId, isDeleted: false })
      .orderBy("createdAt", "desc")
      .limit(500)
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function create(event) {
  try {
    await ensureCollection("tabular_records");
    const openid = getOpenId();
    const d = event.data || event;
    const tableId = d.tableId;
    const recordData = d.data || {};
    const ts = now();
    const res = await db.collection("tabular_records").add({
      data: {
        _openid: openid,
        tableId,
        data: recordData,
        isDeleted: false,
        deletedAt: null,
        createdAt: ts,
        updatedAt: ts,
        version: 1
      }
    });
    await incrTableCount(tableId, 1, ts);
    return {
      success: true,
      data: { _id: res._id, tableId, data: recordData, isDeleted: false,
        createdAt: ts, updatedAt: ts, version: 1 }
    };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function update(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const recordId = d.recordId;
    const recordData = d.data || {};
    const ts = now();
    await db.collection("tabular_records").doc(recordId).update({
      data: { data: recordData, updatedAt: ts, version: db.command.inc(1) }
    });
    await touchTable(tableId, ts);
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function remove(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const recordId = d.recordId;
    const ts = now();
    await db.collection("tabular_records").doc(recordId).update({
      data: { isDeleted: true, deletedAt: ts, updatedAt: ts }
    });
    await incrTableCount(tableId, -1, ts);
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 批量操作 ============

async function batchAdd(event) {
  try {
    await ensureCollection("tabular_records");
    const openid = getOpenId();
    const d = event.data || event;
    const tableId = d.tableId;
    const records = d.records || [];
    let count = 0;

    for (let i = 0; i < records.length; i++) {
      const ts = now();
      await db.collection("tabular_records").add({
        data: {
          _openid: openid,
          tableId,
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
      await incrTableCount(tableId, count, now());
    }
    return { success: true, data: { imported: count } };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 回收站 ============

async function getDeleted(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const res = await db.collection("tabular_records")
      .where({ tableId, isDeleted: true })
      .orderBy("deletedAt", "desc")
      .limit(500)
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function restore(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const recordId = d.recordId;
    const ts = now();
    await db.collection("tabular_records").doc(recordId).update({
      data: { isDeleted: false, deletedAt: null, updatedAt: ts }
    });
    await incrTableCount(tableId, 1, ts);
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function purge(event) {
  try {
    const d = event.data || event;
    const recordId = d.recordId;
    await db.collection("tabular_records").doc(recordId).remove();
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 搜索 ============

async function search(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const keyword = d.keyword || "";
    // 简单全文搜索：用 regex 匹配 data 字段中的值
    const res = await db.collection("tabular_records")
      .where({
        tableId,
        isDeleted: false,
        "data.note": db.RegExp({ regexp: keyword, options: "i" })
      })
      .orderBy("createdAt", "desc")
      .limit(200)
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 主入口 ============

const handlers = { getList, create, update, remove, batchAdd,
  getDeleted, restore, purge, search };

exports.main = async (event, context) => {
  const type = event.type;
  if (handlers[type]) {
    return await handlers[type](event);
  }
  return { success: false, errMsg: "Unknown type: " + type };
};
