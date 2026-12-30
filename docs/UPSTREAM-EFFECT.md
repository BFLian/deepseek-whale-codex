# MeteorNOX 原版效果基线与移植边界

## 源

- 仓库：`MeteorNOX/DeepSeek-Balance-Whale-Widget`
- 版本：`0.4.3`
- 快照提交：`61d68ed52c51428b1a39df72287fe58df4d939be`
- 前端源文件：`assets/whale-widget.js`
- 默认气泡来源：该文件中的 `BUBBLE_DEFAULT_ITEMS`

## 完整复制范围

- `assets/whale-widget.js`
- `assets/` 下的立绘、GIF、MP3、WAV 与 README 展示图
- 原版默认可编辑气泡快照及第二次点击队列
- 原版菜单、拖动吸附、翻转、音效、资源管理、气泡编辑器和自定义角色逻辑

## Codex 本地增强补丁

原版脚本只在检测到 DSH React 聊天输入区后启动。Codex 伴随组件本身就是一个专用透明
页面，没有 DSH React 根节点，因此将入口改为立即调用 `dshwStartOnce()`。

用户后续明确要求的三项增强直接记录在同一文件：

- 鼠标中键命中鲸鱼后打开 DeepSeek 充值页；
- 缩短原版气泡文字和轮廓的入场延迟；
- 气泡内容切换等待从 120ms 缩短到 40ms。

除上述入口、快捷键和响应速度补丁外，原版视觉、菜单、气泡结构、文案和交互逻辑
保持上游原样。

Codex 的插件注册、Windows 跟随窗口、IPC、账号凭据读取、账本和 MCP 仍由本仓库的
`desktop/` 与 `runtime/` 承担，不写回原版前端。

## 回归方式

- `tests/bubble-shared-config.test.mjs` 从当前前端文件重新提取 `BUBBLE_DEFAULT_ITEMS`，
  并与主机默认气泡逐项比较。
- 原版仓库自带的 `tools/ci-audit.mjs` 等前端审计工具作为下一阶段 CI 入口接入。
- v0.4 针对 Codex 定制前端的测试不再作为原版效果的正确性标准；后端、账本、连通性、
  安全与原生区域测试继续保留。
