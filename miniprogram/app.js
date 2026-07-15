var syncService = require('./services/syncService');
var syncStore = require('./store/syncStore');
var userStore = require('./store/userStore');

App({
  onLaunch: function () {
    this.globalData = {
      env: "cloud1-d0g5qfub551407821",
    };
    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true,
      });
    }

    // 初始化用户配置
    try {
      userStore.loadSettings();
    } catch (e) {
      console.error('[App] userStore init failed:', e);
    }

    // 监听网络状态变化
    var that = this;
    wx.onNetworkStatusChange(function (res) {
      if (res.isConnected) {
        // 恢复网络，尝试同步
        syncStore.setPending();
        syncService.processQueue().catch(function (err) {
          console.error('[App] Network restored sync failed:', err);
        });
      } else {
        syncStore.setOffline();
      }
    });
  },

  onShow: function () {
    if (this.globalData && this.globalData.env) {
      // 检查网络状态
      wx.getNetworkType({
        success: function (res) {
          if (res.networkType === 'none') {
            syncStore.setOffline();
          }
        }
      });

      // 后台同步
      try {
        syncService.processQueue().catch(function (err) {
          console.error('[App] Background sync failed:', err);
        });
      } catch (e) {
        console.error('[App] Sync init failed:', e);
      }

      // 刷新同步状态
      syncStore.refresh();
    }
  },

  // 暴露 Store 供全局访问
  getSyncStore: function () { return syncStore; },
  getUserStore: function () { return userStore; }
});
