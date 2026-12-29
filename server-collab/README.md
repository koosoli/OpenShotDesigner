# OpenShotDesigner 临时云服务器版 / Temporary cloud-server edition

剧组使用期间租一台小云服务器，组员在任何地方输网址、名字、密码登录，
服务器按权限只发他能看的内容；杀青导出备份后删机，不再花钱。
Rent a small cloud server for the production; crew sign in from anywhere
with name + password and only receive what their permission allows.
Export a backup at wrap, then delete the machine.

## 选哪里的服务器（国内国外都能用）/ Where to rent

原则：**剧组主要在哪，就近选**，延迟最低、最稳。

- **国内剧组 → 国内云**（阿里云 / 腾讯云轻量应用服务器，2 核 2G 足够，
  约 ¥40–80/月，活动价更低）。需要实名注册账号。
  - **备案注意**：用域名指向国内服务器对外提供网站，域名要 ICP 备案
    （个人备案约 1–3 周）。**免备案走法**：直接用 `http://服务器IP:3000`
    访问，不用域名；或用已备案域名。剧组内部用 IP+端口最省事。
  - 注意：国内云默认安全组要放行 3000 端口（控制台里加一条规则）。
- **国外剧组 / 跨国剧组 → 国外云**（Hetzner 约 €4–6/月、Vultr / DigitalOcean
  约 $6/月起，2 核 2G）。注册需邮箱+支付卡（部分支持支付宝/PayPal）。
  无备案问题，可绑域名+免费 HTTPS 证书。
- **国内访问境外服务器**：延迟通常 150–300ms，偶有波动/不可达，
  晚高峰更明显；剧组全在国内就别选境外。反过来国外访问国内服务器同样慢。
- 界面中/英/德三语已有，登录后在项目库右上角切换。

## 部署（一条命令）/ Deploy

1. 租一台 Ubuntu 22.04/24.04 小机器，把本仓库传上去（或 git clone 你的 Fork）。
2. `cd server-collab && bash deploy.sh`
   脚本装 Docker、生成管理员令牌（**抄下来**）、构建并启动。
3. 云控制台安全组/防火墙放行 **3000** 端口。
4. 制片人先在本地版里把项目权限设好（每人密码、打勾、恢复码抄好），
   导出项目 JSON，然后导入服务器（把令牌和文件换成你的）：

   ```bash
   curl -X POST http://<服务器IP>:3000/api/import \
     -H "x-admin-token: <管理员令牌>" -H "Content-Type: application/json" \
     --data-binary @project.json
   ```

5. 把 `http://<服务器IP>:3000` 发给组员，输演职名单名字+密码进入。

## 日常与杀青 / Daily use & wrap

- 制片人管所有人；部门领导只管本部门组员；组员没有权限功能。
  服务器端校验：无权模块数据不下发，只读模块改了也存不进去。
- 忘记密码：登录页用制片人恢复码重置；领导可在演职里重置组员密码。
- **备份**：制片人登录后访问 `/api/export` 下载完整项目 JSON；
  服务器 `server-collab/data/project.json` 也是完整数据，建议定期拷走。
- **杀青删机前**：先导出备份并确认能打开，再在云控制台释放/删除实例，
  停止计费。数据只在那台机器上，删机即删数据。
- 安全提醒：IP+端口是 HTTP 明文，密码在网络上不加密；剧组内部临时用
  可接受，长期/敏感项目请绑域名上 HTTPS（国外云用 Caddy 一行自动证书；
  国内需备案域名）。管理员令牌只用于导入，别发给组员。

## 本地试跑 / Local trial

```bash
npm run build
OSD_ADMIN_TOKEN=dev node server-collab/server.mjs   # http://localhost:3000
node server-collab/test-server.mjs                  # 两账号权限自测
```
