# Codex 余额小鲸鱼 v0.5.2

这是 MeteorNOX 原版小鲸鱼 0.4.3 的 Codex 桌面适配版。

## 主要特性

- 完整使用 MeteorNOX 0.4.3 的前端、立绘、动画、音效、菜单、气泡编辑器与默认气泡序列。
- 作为 Codex 本地插件和 Windows 透明伴随组件运行，支持窗口跟随、本地 IPC、账本与 MCP。
- Codex 接 DeepSeek API 时可显示真实余额、今日已用、峰谷时段、Token 与缓存统计。
- 修复原版“自定义泡泡”保存后不关闭，以及点击推进、气泡框库等附加设置无法持久化。
- 气泡首屏和内容切换提速，适合快速连续点击。
- 鼠标中键点击鲸鱼可打开 DeepSeek 充值页。
- 测试基线：596 项兼容测试、原上游审计自检 14/14、前端层级审计通过。

## 模型适配范围

- **Codex 接 DeepSeek API：** 完整适配。
- **Codex 接官方 ChatGPT 账号：** 可以运行，订阅额度显示仍需额外适配。
- **Codex 接 OpenAI API Key：** 可以运行，但不能查询账户余额，只能使用本地 Token/估算数据。

## 安装

要求 Windows 10/11 x64、Node.js 24+（含 npm）、支持本地插件的 Codex Desktop。

```powershell
git clone https://github.com/BFLian/deepseek-whale-codex.git
cd deepseek-whale-codex
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\install-package.ps1
```

首次安装需要联网下载 Electron。安装回执位于 `%LOCALAPPDATA%\CodexWhale\backups`。

## 来源与许可

- 原版视觉与前端：`MeteorNOX/DeepSeek-Balance-Whale-Widget` 0.4.3
- Codex 外壳基础：`Yang-huai406/Codex-Whale-Public`
- 当前维护仓库：`BFLian/deepseek-whale-codex`

项目代码使用 MIT License；原版立绘、动图和音效遵循上游“按原样提供”的素材范围。

---

## English summary

DeepSeek Balance Whale for Codex v0.5.2 brings the original MeteorNOX
0.4.3 visual experience to Codex Desktop through a local plugin and Windows
transparent companion.

Highlights include original artwork and bubble scenes, Codex window following,
DeepSeek balance and usage, persistent original bubble-editor settings, faster
bubble transitions, middle-click access to the DeepSeek top-up page, and a
596-test compatibility suite.

The DeepSeek API path is fully adapted. Official ChatGPT login and OpenAI API
key environments can run the companion, but subscription-quota display and
OpenAI account balance remain outside the current complete adapter scope.
