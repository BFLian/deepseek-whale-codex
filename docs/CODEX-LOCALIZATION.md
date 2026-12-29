# 小鲸鱼 Codex 本土化分支

本分支以原作者认可的 Codex 适配线 `codex-v0.4.1` 为底座，把当前 Windows
小鲸鱼的外观、交互、数据口径和默认值迁回 Codex 原生伴随体系。它不是重新设计的
另一只宠物，也不修改或注入 Codex 安装文件。

## 不可变的产品目标

- 使用当前 `DSniang1.png`、`rua.gif` 和原音效，不替换角色美术。
- 保留余额、今日已用、本轮真实 usage、峰谷金额和本轮缓存命中率。
- 保留启动隐藏、`Ctrl+Shift+Z` 显示/隐藏及无菜单按钮的极简外观。
- 保留右下角、拖动、吸附、按压 Q 弹和随机台词体验。
- 右键直接打开 DeepSeek 官方用量页，而不是先进入 Codex Maid 式菜单。
- 保留 `whale_balance`、`whale_last_turn`、`whale_widget` 的工具语义。
- 当前 `~/.deepseek-whale` 数据和已安装插件只读保留，不自动覆盖。

## 来源与版本

- 旧版运行基线：`bones112624-crypto/deepseek-usage-whale` 加本机定制。
- 原始 DSH 项目：`MeteorNOX/DeepSeek-Balance-Whale-Widget`。
- Codex 适配上游：`Yang-huai406/Codex-Whale-Public`。
- 本分支基线标签：`codex-v0.4.1`。
- 本分支版本：`0.2.0`，在 `package.json` 的 `localization` 字段中单独记录。

代码沿用上游 MIT 许可。图片、动图和音频仍按上游 `PROVENANCE.md` 的 as-is
素材范围使用，不因代码许可而扩大素材授权。

## v0.1.0：兼容层

新增 `scripts/localize-current-whale.mjs`，把旧版安全配置映射到 Codex 分支：

| 旧配置或能力 | Codex 分支落点 |
| --- | --- |
| `scale`、`sound`、`vol`、`soundSet`、`bubbleOn`、`turnCostOn`、自动关闭秒数 | `.dshw-size.json` |
| `quitHotkey = Ctrl+Shift+Z` | `hotkey-settings.json`，仍是显示/隐藏切换 |
| 右下角、无菜单按钮 | `ui-state.json` 的右下角锚点和 `menuBtnHide` |
| `startHidden` | `local-compat.json`，由桌面主进程在首屏可见前应用 |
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

## 后续版本

- `0.3.x`：增加本分支安装入口、旧插件只读备份和回退入口。
- `0.4.x`：实机验收 150% / 175% DPI、多显示器、最小化恢复和右键外链。
- `0.5.x`：冻结并发布首个可日常替换版本。

## 当前限制

- v0.2.0 尚未自动安装或替换正在运行的小鲸鱼。
- 账本已导入新数据目录，但新挂件尚未启动；切换前可以再次运行导入以补当天差额。
- Electron 运行时、真实桌面显示和 Codex 窗口跟随仍需在安装版本中实机验收。
- 若 1%–5% 的显示细节因 Chromium 字形或透明合成不同而变化，以用户截图为准继续修正，
  不通过更换角色素材解决。
