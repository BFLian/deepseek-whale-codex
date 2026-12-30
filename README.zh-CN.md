# Codex 余额小鲸鱼

[English](README.md) | **简体中文**

![版本](https://img.shields.io/badge/version-v0.5.2-blue)
![平台](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0078D4)
![宿主](https://img.shields.io/badge/host-Codex%20Desktop-111827)
![测试](https://img.shields.io/badge/tests-596%20passing-2ea44f)
![许可](https://img.shields.io/badge/code-MIT-green)

<p align="center">
  <img src="docs/media/promo-zh-CN.jpg" width="100%" alt="Codex 余额小鲸鱼">
</p>

> 把 [MeteorNOX/DeepSeek-Balance-Whale-Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)
> 0.4.3 的完整效果带到 Codex 桌面端的 Windows 依赖伴随挂件。

**当前版本：** `v0.5.2` · **平台：** Windows 10/11 x64 · **宿主：** Codex Desktop · **插件：** `api-balance-whale@personal`

## 项目定位

本项目是 MeteorNOX 原版小鲸鱼的 Codex 适配版。

项目直接使用 MeteorNOX 原版 0.4.3 的前端、立绘、动画、音效、菜单、气泡编辑器和
默认气泡序列；Codex 侧通过专用的 Electron 透明伴随组件接入，提供窗口跟随、
插件注册、本地 IPC、本地账本和真实数据读取。

### 模型适配范围

- **Codex 接 DeepSeek API：完整适配。** 支持真实余额、今日已用、峰谷时段、
  Token 用量、每轮消耗和缓存统计。
- **Codex 接官方 ChatGPT 账号：可运行，订阅额度适配尚不完整。** 小鲸鱼外观、
  交互、音效和本地 Token 统计可以工作，后端也能读取 Codex 的 5 小时/每周额度
  数据；当前原版前端不会自动切换到“Codex 订阅”模式，额度显示仍需额外适配。
- **Codex 接 OpenAI API Key：可运行，但不能查询账户余额。** OpenAI 没有与
  DeepSeek `/user/balance` 对应的公开余额接口，因此只能显示本地 Token 和估算
  用量，不能显示剩余账户金额。
- **中键快捷入口：** 当前固定打开 DeepSeek 充值页；Codex 接官方 ChatGPT 或
  OpenAI API 时，后续应改为对应用量页面，或在该模式下禁用。

小鲸鱼会：

- 跟随 Codex 窗口显示，并在最小化时隐藏；
- 显示 Codex 当前 API 服务商的真实余额；
- 作为 Codex 本地插件安装，并通过 MCP 提供查询工具；
- 在本地记录账户余额、已观测消费和 Token 用量；
- 只通过私有本地通道通信，不展示或上传 API Key；
- 保留原版月匠小鲸鱼的外观和交互。

Codex 宿主只对原版前端记录了少量明确补丁：在专用透明页面自动启动、加快气泡
过渡、增加中键 DeepSeek 充值入口。

[快速开始](#安装) · [主要功能](#主要功能) · [English README](README.md) · [版本发布](https://github.com/BFLian/deepseek-whale-codex/releases)

## 主要功能

- **原版视觉效果**：月匠 0.4.3 的立绘、字形、气泡形状、首屏布局和随机后续队列。
- **拖动与贴边**：拖动、比例/像素吸附、四边四角、贴左翻转。
- **完整自定义气泡**：首次/再次点击气泡、并列加权、文字/图片/随机语句、逐模块
  字体颜色、气泡框库、点按角色推进队列。
- **原版音效与资源**：按压/松开音、任务结束音、提问/授权音、自定义角色、
  GIF 图库与音效片段管理。
- **DeepSeek 余额与用量**：真实 API 余额、今日已观测消费、Token 统计、峰谷规则。
- **Codex 原生外壳**：本地插件、窗口跟随、本地 IPC、Windows 原生透明区域、MCP。
- **更快的反馈**：气泡文字约 100ms 出现，气泡内容切换约 40ms。
- **中键快捷入口**：鼠标放在鲸鱼上按滚轮中键，打开 DeepSeek 充值页
  `https://platform.deepseek.com/top_up`。

## 默认效果

<p align="center">
  <img src="assets/rua.gif" width="128" alt="月匠原版动态小鲸鱼">
</p>

第一次点击小鲸鱼，使用 MeteorNOX 原版 0.4.3 默认首屏：

1. `DeepSeek 余额`
2. 账户余额
3. 今日已用
4. 红/绿峰谷胶囊
5. 峰谷切换倒计时

第二次点击使用原版随机语句或图片队列，不替换成 Codex 自制内容。

## 安装

### 环境要求

- Windows 10 / Windows 11 x64
- 支持本地插件和 `codex plugin` 的 Codex Desktop
- Node.js 24 或更新版本，包含 npm
- 首次安装需要联网下载 Electron

### 从源码安装

```powershell
git clone https://github.com/BFLian/deepseek-whale-codex.git
cd deepseek-whale-codex

# 只读预检
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\install-package.ps1 -CheckOnly

# 安装桌面组件、Codex 插件和跟随任务
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\install-package.ps1
```

安装器会在 `%LOCALAPPDATA%\CodexWhale\backups` 保存私有回滚回执。

- 程序目录通常为：`%USERPROFILE%\plugins\api-balance-whale`
- 数据目录通常为：`%USERPROFILE%\.codex\whale-widget`

安装后请新建一个 Codex 聊天，以加载新的插件、Skill 和 MCP 工具。

## 使用

- 点击鲸鱼：打开第一次点击气泡。
- 再点鲸鱼或点气泡：按原版气泡队列推进。
- 拖动鲸鱼到边缘/角落：松手后吸附。
- 右键或菜单按钮：打开原版设置、气泡编辑、角色、音效和资源管理。
- 鼠标放在鲸鱼上按中键：打开 DeepSeek 充值页面。
- 配置了全局快捷键时：按原版快捷键显示/隐藏。

## 项目结构

| 目录 | 作用 |
| --- | --- |
| `assets/whale-widget.js` | MeteorNOX 0.4.3 原版前端及少量本地增强补丁 |
| `assets/` | 原版角色、GIF、图片和音频素材 |
| `desktop/` | Electron 透明伴随壳、Windows 跟随和原生区域保护 |
| `runtime/` | 本地 IPC、服务商连接、账本、MCP 和 Token 统计 |
| `lib/` | 挂件宿主、气泡存储、媒体校验与本地资源接口 |
| `scripts/` | 安装、迁移、审计和回归入口 |
| `docs/` | 本土化说明、上游效果边界及原上游 Codex 文档 |

## 隐私与数据

- API 凭据只从本机 Codex 配置或环境变量读取。
- 密钥不会打印、写入账本或发送到无关服务。
- 余额和 Token 统计保存在本机。
- 伴随组件使用私有本地 IPC，不需要网页账户或托管面板。
- 中键只打开固定的 DeepSeek 充值网址。

## 测试

`v0.5` 以后使用适配原版前端的测试入口。旧的 Codex 自制前端测试保留在仓库作历史
参考，但不再作为原版效果的正确性标准：

```powershell
node scripts/test-codex-upstream.mjs
```

当前验证：

- **596 项兼容测试**
- **原上游审计自检 14/14**
- **原上游前端浮层层级审计**
- 覆盖气泡保存兼容、设置往返、安装器、账务、MCP、安全、原生窗口和迁移

原版效果与修改边界见 [docs/UPSTREAM-EFFECT.md](docs/UPSTREAM-EFFECT.md)，Codex
适配历程见 [docs/CODEX-LOCALIZATION.md](docs/CODEX-LOCALIZATION.md)。

## 已知边界

- 当前主要支持 Windows Codex Desktop。
- DSH 专属的多模型管理面板在 Codex 适配层做了精简，服务商仍由 Codex 自己管理。
- 提问/授权等待气泡依赖宿主交互事件，当前不会对每一种 Codex 提示自动生成。
- DeepSeek 余额人工校正和在线更新检查属于兼容占位，不是完整 DSH 宿主实现。
- 原版美术和音效遵循上游“按原样提供”的素材条款，不自动包含在代码 MIT 许可中。

## 版本历史

| 版本 | 主要变化 |
| --- | --- |
| `v0.1.0` | Codex 兼容配置和基础迁移 |
| `v0.2.0` | 旧消费账本安全导入 |
| `v0.3.x` | 可安装 Electron 伴随组件、原生跟随和启动行为 |
| `v0.4.x` | 本地交互与视觉实验版 |
| `v0.5.0` | 整体切换为 MeteorNOX 原版 0.4.3 效果 |
| `v0.5.1` | 修复原版气泡编辑器保存并持久化附加设置 |
| `v0.5.2` | 增加中键充值入口并加快气泡过渡 |

完整记录见 [LOCAL_CHANGELOG.md](LOCAL_CHANGELOG.md)。

## 来源与许可

### 上游项目

- [MeteorNOX/DeepSeek-Balance-Whale-Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)
  —— 原版 DSH 小鲸鱼、前端、视觉设计和素材。
- [Yang-huai406/Codex-Whale-Public](https://github.com/Yang-huai406/Codex-Whale-Public)
  —— Codex 伴随组件与 Windows 原生外壳基础。
- [bones112624-crypto/deepseek-usage-whale](https://github.com/bones112624-crypto/deepseek-usage-whale)
  —— 本土化早期使用的 Windows/Codex 迁移版本。

### 许可证

项目代码使用 MIT License。原版立绘、GIF 和音效遵循上游素材条款，详见
[PROVENANCE.md](PROVENANCE.md) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

本项目是独立社区适配，与 OpenAI、DeepSeek、MeteorNOX 及原素材权利人不存隶属关系。

## 支持项目

如果这只小鲸鱼让你的 Codex 桌面更舒服了一点，可以给仓库点一颗星，或者把截图分享给
同样使用 Codex 的朋友。星标不会改变软件功能，但能让更多用户更容易发现这个项目。
