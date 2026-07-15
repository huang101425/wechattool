// cleanupService — 定时清理过期软删除数据，检测异常
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const BATCH_SIZE = 100;

exports.main = async (event, context) => {
  console.log('[cleanupService] Triggered:', new Date().toISOString());

  const cutoff = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();
  let purgedRecords = 0;
  let purgedTables = 0;
  let anomaliesDetected = 0;

  try {
    // 1. 清理过期软删除记录
    purgedRecords = await purgeExpired('tabular_records', cutoff);
    console.log('[cleanupService] Purged records:', purgedRecords);

    // 2. 清理过期软删除表格
    purgedTables = await purgeExpired('tabular_tables', cutoff);
    console.log('[cleanupService] Purged tables:', purgedTables);

    // 3. 异常检测：查找空表（有表头但长期无记录）
    anomaliesDetected = await detectEmptyTables();
    console.log('[cleanupService] Empty tables detected:', anomaliesDetected);

    return {
      success: true,
      data: {
        purgedRecords,
        purgedTables,
        anomaliesDetected,
        timestamp: new Date().toISOString()
      }
    };
  } catch (e) {
    console.error('[cleanupService] Error:', e);
    return { success: false, message: e.message };
  }
};

/**
 * 批量清理过期软删除数据
 */
async function purgeExpired(collectionName, cutoff) {
  let totalPurged = 0;

  while (true) {
    const res = await db.collection(collectionName)
      .where({
        isDeleted: true,
        deletedAt: _.lt(cutoff)
      })
      .limit(BATCH_SIZE)
      .get();

    if (!res.data || res.data.length === 0) break;

    const ids = res.data.map(r => r._id);

    // 分批删除
    for (let i = 0; i < ids.length; i += 20) {
      const batch = ids.slice(i, i + 20);
      await db.collection(collectionName)
        .where({ _id: _.in(batch) })
        .remove();
    }

    totalPurged += ids.length;
    console.log(`[cleanupService] ${collectionName} batch purged: ${ids.length}`);
  }

  return totalPurged;
}

/**
 * 检测空表异常（创建超过7天但无记录的表）
 */
async function detectEmptyTables() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const res = await db.collection('tabular_tables')
    .where({
      isDeleted: false,
      isArchived: false,
      recordCount: 0,
      createdAt: _.lt(sevenDaysAgo)
    })
    .count();

  return res.total || 0;
}
