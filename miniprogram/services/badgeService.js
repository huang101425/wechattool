// 成就徽章服务 — 徽章检测、解锁、同步

var BADGES = require('../constants/badges');

var STORAGE_KEY = 'badges_unlocked';

/**
 * 获取已解锁徽章列表
 */
function getUnlockedBadges() {
  try {
    var raw = wx.getStorageSync(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

/**
 * 保存已解锁徽章
 */
function saveUnlockedBadges(badges) {
  try {
    wx.setStorageSync(STORAGE_KEY, JSON.stringify(badges));
  } catch (e) { /* ignore */ }
}

/**
 * 解锁徽章
 */
function unlockBadge(badgeId) {
  var badges = getUnlockedBadges();
  var found = false;
  for (var i = 0; i < badges.length; i++) {
    if (badges[i].badgeId === badgeId) {
      badges[i].count = (badges[i].count || 1) + 1;
      found = true;
      break;
    }
  }
  if (!found) {
    badges.push({
      badgeId: badgeId,
      unlockedAt: new Date().toISOString(),
      count: 1
    });
  }
  saveUnlockedBadges(badges);
  return BADGES.find(function (b) { return b.id === badgeId; });
}

/**
 * 检查并自动解锁所有满足条件的徽章
 */
function checkAndUnlockBadges(stats) {
  var unlocked = getUnlockedBadges();
  var newlyUnlocked = [];

  BADGES.forEach(function (badge) {
    // 已解锁的跳过
    var alreadyUnlocked = unlocked.find(function (u) { return u.badgeId === badge.id; });
    if (alreadyUnlocked) return;

    var condition = badge.condition;
    var met = false;

    if (badge.id === 'first_record') met = stats.totalRecords >= 1;
    if (badge.id === 'ten_records') met = stats.totalRecords >= 10;
    if (badge.id === 'hundred_records') met = stats.totalRecords >= 100;
    if (badge.id === 'thousand_records') met = stats.totalRecords >= 1000;
    if (badge.id === 'first_table') met = stats.tableCount >= 1;
    if (badge.id === 'five_tables') met = stats.tableCount >= 5;
    if (badge.id === 'streak_7') met = stats.streakDays >= 7;
    if (badge.id === 'streak_30') met = stats.streakDays >= 30;
    if (badge.id === 'streak_100') met = stats.streakDays >= 100;
    if (badge.id === 'ten_thousand') met = stats.totalAmount >= 10000;

    if (met) {
      var unlockedBadge = unlockBadge(badge.id);
      newlyUnlocked.push(unlockedBadge);
    }
  });

  return newlyUnlocked;
}

/**
 * 获取所有徽章及解锁状态
 */
function getAllBadgesWithStatus(stats) {
  var unlocked = getUnlockedBadges();
  var unlockedMap = {};
  unlocked.forEach(function (u) { unlockedMap[u.badgeId] = true; });

  return BADGES.map(function (badge) {
    return {
      id: badge.id,
      name: badge.name,
      icon: badge.icon,
      description: badge.description,
      category: badge.category,
      unlocked: !!unlockedMap[badge.id],
      progress: getProgress(badge, stats)
    };
  });
}

function getProgress(badge, stats) {
  switch (badge.id) {
    case 'first_record': return Math.min(1, stats.totalRecords || 0) + '/1';
    case 'ten_records': return Math.min(stats.totalRecords || 0, 10) + '/10';
    case 'hundred_records': return Math.min(stats.totalRecords || 0, 100) + '/100';
    case 'thousand_records': return Math.min(stats.totalRecords || 0, 1000) + '/1000';
    case 'first_table': return Math.min(1, stats.tableCount || 0) + '/1';
    case 'five_tables': return Math.min(stats.tableCount || 0, 5) + '/5';
    case 'streak_7': return Math.min(stats.streakDays || 0, 7) + '/7';
    case 'streak_30': return Math.min(stats.streakDays || 0, 30) + '/30';
    case 'streak_100': return Math.min(stats.streakDays || 0, 100) + '/100';
    case 'ten_thousand': return Math.min(stats.totalAmount || 0, 10000) + '/10000';
    default: return '?/1';
  }
}

/**
 * 获取下一个可解锁的徽章
 */
function getNextBadge(stats) {
  var all = getAllBadgesWithStatus(stats);
  var locked = all.filter(function (b) { return !b.unlocked; });
  return locked.length > 0 ? locked[0] : null;
}

module.exports = {
  getUnlockedBadges: getUnlockedBadges,
  saveUnlockedBadges: saveUnlockedBadges,
  unlockBadge: unlockBadge,
  checkAndUnlockBadges: checkAndUnlockBadges,
  getAllBadgesWithStatus: getAllBadgesWithStatus,
  getNextBadge: getNextBadge
};
