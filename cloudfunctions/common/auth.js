// 云函数公共鉴权模块
const cloud = require("wx-server-sdk");
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

function getOpenId() {
  return cloud.getWXContext().OPENID;
}

module.exports = { getOpenId };
