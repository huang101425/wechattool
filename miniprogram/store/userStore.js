// 用户配置管理 — 主题、字号、视图偏好

var storageService = require('../services/storageService');

var listeners = [];
var state = {
  settings: {
    theme: 'system',       // 'light' | 'dark' | 'system'
    fontSize: 'medium',    // 'small' | 'medium' | 'large'
    defaultView: 'table'   // 'table' | 'card'
  }
};

function getState() {
  return state;
}

function subscribe(fn) {
  listeners.push(fn);
  return function unsubscribe() {
    listeners = listeners.filter(function (l) { return l !== fn; });
  };
}

function notify() {
  var snapshot = {
    settings: {
      theme: state.settings.theme,
      fontSize: state.settings.fontSize,
      defaultView: state.settings.defaultView
    }
  };
  for (var i = 0; i < listeners.length; i++) {
    try { listeners[i](snapshot); } catch (e) { console.error('[userStore] listener error:', e); }
  }
}

// --- Init ---

function loadSettings() {
  var saved = storageService.getUserSettings();
  if (saved) {
    state.settings.theme = saved.theme || state.settings.theme;
    state.settings.fontSize = saved.fontSize || state.settings.fontSize;
    state.settings.defaultView = saved.defaultView || state.settings.defaultView;
  }
  // 检测系统深色模式
  if (state.settings.theme === 'system') {
    var sysInfo = wx.getSystemInfoSync();
    state.settings.theme = (sysInfo.theme === 'dark') ? 'dark' : 'light';
  }
  notify();
}

// --- Actions ---

function setTheme(theme) {
  state.settings.theme = theme;
  saveAndNotify();
}

function setFontSize(fontSize) {
  state.settings.fontSize = fontSize;
  saveAndNotify();
}

function setDefaultView(view) {
  state.settings.defaultView = view;
  saveAndNotify();
}

function saveAndNotify() {
  storageService.setUserSettings(state.settings);
  notify();
}

module.exports = {
  getState: getState,
  subscribe: subscribe,
  loadSettings: loadSettings,
  setTheme: setTheme,
  setFontSize: setFontSize,
  setDefaultView: setDefaultView
};
