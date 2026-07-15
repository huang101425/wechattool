// 性能优化工具 — 防抖、节流、预加载、图片懒加载

/**
 * 防抖 — 延迟执行，适合搜索输入
 */
function debounce(fn, delay) {
  var timer = null;
  return function () {
    var args = arguments;
    var ctx = this;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      fn.apply(ctx, args);
      timer = null;
    }, delay || 300);
  };
}

/**
 * 节流 — 固定频率执行，适合滚动事件
 */
function throttle(fn, interval) {
  var lastTime = 0;
  return function () {
    var now = Date.now();
    if (now - lastTime >= (interval || 100)) {
      lastTime = now;
      fn.apply(this, arguments);
    }
  };
}

/**
 * 图片懒加载 Observer（用于 scroll-view 中大量图片）
 * 返回一个函数，在图片出现时设置 src
 */
function createLazyImageLoader(page) {
  if (!page || !page.createIntersectionObserver) return null;

  var observer = page.createIntersectionObserver({
    thresholds: [0, 0.1],
    observeAll: true
  });

  return {
    observe: function () {
      observer.relativeToViewport({ bottom: 100 }).observe('.lazy-img', function (res) {
        if (res.intersectionRatio > 0 && res.dataset && res.dataset.src) {
          // 通过 triggerEvent 通知组件加载图片
          var comp = page.selectComponent('#' + (res.id || ''));
          if (comp && comp.setData) {
            comp.setData({ loadedSrc: res.dataset.src });
          }
        }
      });
    },
    disconnect: function () {
      observer.disconnect();
    }
  };
}

/**
 * 预加载页面（减少 navigateTo 等待时间）
 */
function preloadPage(url) {
  try {
    // 微信小程序的预加载通过 wx.preloadPage 2.12.0+
    if (typeof wx.preloadPage === 'function') {
      wx.preloadPage({ url: url });
    }
  } catch (e) {
    // 版本不支持，静默失败
  }
}

/**
 * 分批执行 — 将大数组分成小批次处理，避免阻塞 UI
 */
function batchProcess(items, processFn, batchSize, callback) {
  batchSize = batchSize || 10;
  var index = 0;
  var results = [];

  function nextBatch() {
    var end = Math.min(index + batchSize, items.length);
    for (var i = index; i < end; i++) {
      results.push(processFn(items[i], i));
    }
    index = end;

    if (index < items.length) {
      setTimeout(nextBatch, 0);
    } else if (typeof callback === 'function') {
      callback(results);
    }
  }

  nextBatch();
}

/**
 * 图片压缩并上传
 */
function compressImage(src, quality) {
  return new Promise(function (resolve, reject) {
    wx.compressImage({
      src: src,
      quality: quality || 60,
      success: function (res) {
        resolve(res.tempFilePath);
      },
      fail: reject
    });
  });
}

/**
 * 内存使用监控（开发环境）
 */
function logMemoryUsage() {
  try {
    if (typeof wx.getPerformance === 'function') {
      var perf = wx.getPerformance();
      if (perf && perf.memory) {
        console.log('[Perf] JS Heap:', (perf.memory.jsHeapSizeLimit / 1048576).toFixed(1) + 'MB');
      }
    }
  } catch (e) {}
}

module.exports = {
  debounce: debounce,
  throttle: throttle,
  createLazyImageLoader: createLazyImageLoader,
  preloadPage: preloadPage,
  batchProcess: batchProcess,
  compressImage: compressImage,
  logMemoryUsage: logMemoryUsage
};
