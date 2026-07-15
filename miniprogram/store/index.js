// Store 统一入口

var tableStore = require('./tableStore');
var syncStore = require('./syncStore');
var userStore = require('./userStore');

module.exports = {
  tableStore: tableStore,
  syncStore: syncStore,
  userStore: userStore
};
