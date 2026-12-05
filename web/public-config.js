/* 云服务公开配置（publishableKey 只标识应用、无权限；endpoint 是当前应用的数据面地址）。
   来源：workbuddy_cloud_service 激活返回的 publicConfig，2026-11-17。
   这两项按 cloud-service skill 规定可放前端源码（发到浏览器本来可见），但不写日志、不进截图。
   ⚠️ 换应用/重新发布后，必须同步更新这里，否则 Origin 校验会失败。 */
window.MILI_PUBLIC_CONFIG = {
  endpoint: "https://wbapp-7f7y4debens3qs6hx8ndug.app.workbuddy.host",
  oauthRelayBaseUrl: "https://www.workbuddy.cn/v2/as/genie-baas/oauth",
  publishableKey: "wbpk_7f7Y4debENS3qs6Hx8NDug_FlgJrUUBvj1Xzcx8CFren3FbWRUvQVk3"
};
