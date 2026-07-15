// tableService — 表格 CRUD + 归档 + 回收站
const { db, now, ensureCollection } = require("../common/db");
const { getOpenId } = require("../common/auth");

// ============ Table CRUD ============

async function getList() {
  try {
    const openid = getOpenId();
    const res = await db.collection("tabular_tables")
      .where({ _openid: openid, isDeleted: false, isArchived: false })
      .orderBy("updatedAt", "desc")
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function getArchived() {
  try {
    const openid = getOpenId();
    const res = await db.collection("tabular_tables")
      .where({ _openid: openid, isDeleted: false, isArchived: true })
      .orderBy("updatedAt", "desc")
      .get();
    return { success: true, data: res.data };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function create(event) {
  try {
    await ensureCollection("tabular_tables");
    const openid = getOpenId();
    const d = event.data || event;
    const tableName = d.name || "未命名表格";
    const template = d.template || "blank";
    const icon = d.icon || "📋";
    const columns = d.columns || [
      { key: "date", label: "日期", type: "date", required: true },
      { key: "field1", label: "字段1", type: "text" },
      { key: "field2", label: "字段2", type: "text" },
      { key: "field3", label: "字段3", type: "text" }
    ];
    const viewMode = d.viewMode || "table";
    const sortField = d.sortField || "createdAt";
    const sortOrder = d.sortOrder || "desc";
    const statsConfig = d.statsConfig || [];
    const ts = now();
    const res = await db.collection("tabular_tables").add({
      data: {
        _openid: openid,
        name: tableName,
        template, icon, columns,
        viewMode, sortField, sortOrder, statsConfig,
        recordCount: 0,
        isDeleted: false,
        isArchived: false,
        createdAt: ts,
        updatedAt: ts
      }
    });
    return {
      success: true,
      data: {
        _id: res._id, name: tableName, template, icon, columns,
        viewMode, sortField, sortOrder, statsConfig,
        recordCount: 0, isDeleted: false, isArchived: false,
        createdAt: ts, updatedAt: ts
      }
    };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function update(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    const updates = d.updates || {};
    const setData = { updatedAt: now() };
    const allowedFields = ["name", "columns", "isDeleted", "isArchived",
      "icon", "viewMode", "sortField", "sortOrder", "statsConfig"];
    for (const f of allowedFields) {
      if (updates[f] !== undefined) setData[f] = updates[f];
    }
    await db.collection("tabular_tables").doc(tableId).update({ data: setData });
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function remove(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    await db.collection("tabular_tables").doc(tableId).update({
      data: { isDeleted: true, updatedAt: now() }
    });
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function getDeleted() {
  try {
    const openid = getOpenId();
    const res = await db.collection("tabular_tables")
      .where({ _openid: openid, isDeleted: true })
      .orderBy("updatedAt", "desc")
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
    await db.collection("tabular_tables").doc(tableId).update({
      data: { isDeleted: false, updatedAt: now() }
    });
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function purge(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    await db.collection("tabular_tables").doc(tableId).remove();
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function archive(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    await db.collection("tabular_tables").doc(tableId).update({
      data: { isArchived: true, updatedAt: now() }
    });
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

async function unarchive(event) {
  try {
    const d = event.data || event;
    const tableId = d.tableId;
    await db.collection("tabular_tables").doc(tableId).update({
      data: { isArchived: false, updatedAt: now() }
    });
    return { success: true };
  } catch (e) {
    return { success: false, errMsg: e.message };
  }
}

// ============ 主入口 ============

const handlers = { getList, getArchived, create, update, remove,
  getDeleted, restore, purge, archive, unarchive };

exports.main = async (event, context) => {
  const type = event.type;
  if (handlers[type]) {
    return await handlers[type](event);
  }
  return { success: false, errMsg: "Unknown type: " + type };
};
