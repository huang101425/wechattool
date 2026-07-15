// 云函数公共 DB 模块
const cloud = require("wx-server-sdk");
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

function now() {
  return new Date().toISOString();
}

async function ensureCollection(name) {
  try {
    await db.createCollection(name);
  } catch (e) {
    // 集合已存在，忽略
  }
}

module.exports = { db, now, ensureCollection };
