# 小鲸鱼 Codex 本土化分支

本分支以原作者认可的 Codex 适配线 `codex-v0.4.1` 为底座，把当前 Windows
小鲸鱼的外观、交互、数据口径和默认值迁回 Codex 原生伴随体系。它不是重新设计的
另一只宠物，也不修改或注入 Codex 安装文件。

## 不可变的产品目标

- 使用当前 `DSniang1.png`、`rua.gif` 和原音效，不替换角色美术。
- 保留余额、今日已用、本轮真实 usage、峰谷金额和本轮缓存命中率。
- Codex 启动时默认一起显示；`Ctrl+Shift+Z` 保留为临时隐藏/恢复，并保留无菜单按钮的极简外观。
- 保留右下角、拖动、吸附、按压 Q 弹和随机台词体验。
- 右键直接打开 DeepSeek 官方用量页，而不是先进入 Codex Maid 式菜单。
- 保留 `whale_balance`、`whale_last_turn`、`whale_widget` 的工具语义。
- 当前 `~/.deepseek-whale` 数据和已安装插件只读保留，不自动覆盖。

## 来源与版本

- 旧版运行基线：`bones112624-crypto/deepseek-usage-whale` 加本机定制。
- 原始 DSH 项目：`MeteorNOX/DeepSeek-Balance-Whale-Widget`。
- Codex 适配上游：`Yang-huai406/Codex-Whale-Public`。
- 本分支基线标签：`codex-v0.4.1`。
- 本分支版本：`0.5.2`，在 `package.json` 的 `localization` 字段中单独记录。

代码沿用上游 MIT 许可。图片、动图和音频仍按上游 `PROVENANCE.md` 的 as-is
素材范围使用，不因代码许可而扩大素材授权。

## v0.1.0：兼容层

新增 `scripts/localize-current-whale.mjs`，把旧版安全配置映射到 Codex 分支：

| 旧配置或能力 | Codex 分支落点 |
| --- | --- |
| `scale`、`sound`、`vol`、`soundSet`、`bubbleOn`、`turnCostOn`、自动关闭秒数 | `.dshw-size.json` |
| `quitHotkey = Ctrl+Shift+Z` | `hotkey-settings.json`，仍是显示/隐藏切换 |
| 右下角、无菜单按钮 | `ui-state.json` 的右下角锚点和 `menuBtnHide` |
| 启动显示 | `local-compat.json` 默认 `startHidden=false`，等 Codex 窗口就绪后一起显示 |
| 右键官方用量页 | `dshw-v-local-profile`，固定在 `https://platform.deepseek.com/usage` |
| `whale_last_turn` | `runtime/current-whale-last-turn.mjs`，继续读 Codex `turn_token_usage` |
| `whale_widget` | MCP 兼容别名，支持 start / stop / status |

迁移脚本不会复制 API Key，也不会删除旧数据。旧 `usage.json` 和
`last-turn.json` 只复制到目标目录的 `legacy-current-whale/` 作为非活动快照，
供后续版本显式导入；它们不会与新账本混算。

预演：

```powershell
node scripts/localize-current-whale.mjs --dry-run --json
```

默认目标为 `%USERPROFILE%\.codex\whale-widget`。已有目标文件默认跳过，只有明确
加入 `--force` 才会覆盖。正式安装前仍应保留上游安装器生成的私有回滚回执。

## v0.2.0：旧账本安全导入

`scripts/import-current-ledger.mjs` 把旧版近似每日消费导入当前 Codex API 的
匿名 CNY 账本：

- 历史数组和非空日的零消费都写入 `history`；缺失日期继续保持“未知”，不伪造零。
- 旧版当天金额写入当前 `observed`，并保存旧 `lastBalance` 作为后续余额差分的锚点。
- 新 Codex 已经真实观测到的日期和当天数据优先，旧版数据不会覆盖或相加。
- 相同源文件重复运行是幂等的；旧版继续运行且当天金额增长时，只在 Codex 还没有
  真实采样的情况下补差额。一旦 Codex 开始真实采样，输入账本永久让位。
- 修改活动账本前生成带时间戳的备份，并写入来源 SHA-256 和导入回执。
- 只读取配置计算匿名账户标识；不输出、不复制 API Key，也不发起余额网络请求。

预演和正式导入：

```powershell
node scripts/import-current-ledger.mjs --dry-run --json
node scripts/import-current-ledger.mjs --json
```

## v0.3.0：可安装与可回退试运行

本版修复了上游 Windows 安装器只在非 Windows 分支读取 `npm_execpath` 的缺陷。
因此可以由指定的 Node 24 和 npm-cli.js 安装 Electron，不要求改动系统全局环境。

本机实际安装结果：

- 新插件代码：`%USERPROFILE%\plugins\api-balance-whale`。
- Electron 44.3.0：`%USERPROFILE%\.codex\whale-widget\desktop-runtime`，不进入源码仓库。
- Codex 插件：`api-balance-whale@personal`，已安装并启用。
- 跟随任务：`Codex API Balance Whale`，由无控制台的 WinExe 启动器运行。
- 新挂件处于启动隐藏状态，`Control+Shift+Z` 注册成功，宿主窗口跟随与原生区域保护已验证。
- 旧插件源码、缓存版本和 `~/.deepseek-whale` 已备份到
  `%LOCALAPPDATA%\CodexWhale\current-whale-backups`，并保留 `latest` 指针。
- 试运行期间旧版配置临时设为 `followCodex=false`，旧进程已正常收起，避免两个挂件
  争用同一个快捷键。

上游安装器生成私有回执并提供 `rollback-package.ps1`。回退新插件后，再把旧配置的
`followCodex` 恢复为 `true` 并通过旧版 `whale.mjs start` 启动旧鲸鱼。旧版备份不依赖
新版本是否仍在运行。

## 后续版本

- `0.5.0`：推翻前面所有局部交互改动；完整切换为 MeteorNOX 原版 0.4.3 前端效果。
- `0.3.1` 起，旧版 `startHidden=true` 不再自动继承；需要启动隐藏时才显式加
  `--start-hidden`。这避免完全退出并重开 Codex 后还要再按一次快捷键。
- `0.4.2`：固定右下角、为原生滚动条保留 10px、气泡显示峰谷与缓存、三次点击循环和无托盘界面。
- `0.5.x`：实机验收 150% / 175% DPI、多显示器、小窗口避让、最小化恢复和右键外链。
- `0.6.x`：冻结并发布首个可日常替换版本。

## v0.4.0：桌角交互

本版只改本地兼容 profile，不改变余额、账本、MCP 或上游默认行为：

- 小鲸鱼最终位置固定为宿主右下角；身体本身不可拖走。
- 通过 `scrollGapOn=true`、`scrollGapPx=10` 给 Codex 原生滚动条留出空间，让鲸鱼右缘
  刚好贴住滚动条。
- 气泡整体从下方弹性冒出，先轻微放大回弹再稳定；消失时先缩小再向下沉。
- 第一次点击鲸鱼显示余额；第二次切换到共享后续气泡中的随机语句或图片；第三次
  收起气泡。自动关闭后再次点击仍从第一条开始。
- 第一个余额气泡追加当前“高峰时段 / 空闲时段”和“本轮缓存命中”。峰谷使用
  `/api/pricing` 的官方直连规则；缓存命中使用 Codex 本轮 `turn_token_usage`。
- 本地兼容模式的文字淡入统一为零延迟约 110ms；第一条余额气泡与第二、第三条使用
  相同节奏，切换缓冲层的淡出/淡入也从 160ms 缩短到 110ms。
- 本地兼容模式不再创建 Windows 托盘图标；`Ctrl+Shift+Z` 仍用于临时隐藏/恢复。

## 当前限制

- v0.3.1 默认随 Codex 显示，旧鲸鱼仍保留为正式回退；窗口缩小时的避让留到后续版本。
- 新挂件开始真实观测后，输入账本会自动停止参与当天计算；切换前仍可运行导入器补差额。
- Electron 运行时、真实桌面显示和 Codex 窗口跟随仍需在安装版本中实机验收。
- 若 1%–5% 的显示细节因 Chromium 字形或透明合成不同而变化，以用户截图为准继续修正，
  不通过更换角色素材解决。

## v0.5.0：原版效果整体移植

本版不再以 v0.1-v0.4 的固定位置、三次点击、文字动画等定制作为产品目标：

- `assets/whale-widget.js` 整体替换为 `MeteorNOX/DeepSeek-Balance-Whale-Widget`
  0.4.3 的原文件，仅把 DSH 聊天根节点的启动探测改为在 Codex 专用透明页面立即启动。
- `assets/` 下原版的角色、动图、GIF、音效和任务提示音全部同步复制。
- 默认气泡恢复为原版快照：DeepSeek 余额、今日已用、峰谷胶囊、峰谷倒计时，以及
  原版的第二次点击随机语句/图片队列。
- 恢复原版菜单、对齐与翻转、气泡编辑器、自定义角色/音视频资源、音量与动画参数；
  不保留 v0.4 的固定右下角、强制三次点击和另加文字动画等效果覆盖；Codex 外壳仍按
  本机设置不创建系统托盘图标。
- 运行时不再删除 `peak`、`nextpeak`、`pricingSchedule`、`peakMode`。
- `lib/bubble-defaults.mjs` 由原版前端中的 `BUBBLE_DEFAULT_ITEMS` 自动提取，测试
  继续绑定前端默认值与主机默认值，防止两者漂移。

旧的 v0.4 视觉配置保存在
`%USERPROFILE%\.codex\whale-widget\legacy-current-whale\v044-visual-reset-20261230`
和 `upstream-effect-reset-2`，没有删除旧账本或旧插件备份。

## v0.5.1：保存兼容修复

- 原版编辑器不发送共享配置 revision；单窗口 Codex 主机现在自动绑定当前 revision，
  保存成功后正常返回 `config` 并关闭“自定义泡泡”窗口。
- 共享气泡配置按模式保留 `tapAdvance`、`frames`、`defaultFrameId`，点击推进与泡泡框
  设置在保存后可以重新读取。
- 尺寸配置补齐 `pressOn`、`peakMode`、`codexStatsOn` 的读取、写入与响应。
- 回归覆盖首次保存、已有配置再次保存、附加字段往返及设置重载。

## v0.5.2：本地操作增强

- 鼠标悬停并点击小鲸鱼时，鼠标中键打开 DeepSeek 充值页
  `https://platform.deepseek.com/top_up`；透明区域、气泡和菜单不会误触发。
- 原版气泡首次文字延迟从 360ms 降至 100ms，轮廓与尾巴错峰缩短。
- 已打开气泡的内容切换等待从 120ms 降至 40ms，连续点击能更快看到最新内容。
