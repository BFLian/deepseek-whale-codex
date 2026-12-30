# DeepSeek Balance Whale for Codex

**English** | [简体中文](README.zh-CN.md)

![Version](https://img.shields.io/badge/version-v0.5.2-blue)
![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0078D4)
![Host](https://img.shields.io/badge/host-Codex%20Desktop-111827)
![Tests](https://img.shields.io/badge/tests-596%20passing-2ea44f)
![License](https://img.shields.io/badge/code-MIT-green)

<p align="center">
  <img src="docs/media/social-preview.jpg" width="100%" alt="DeepSeek Balance Whale for Codex">
</p>

> A Windows desktop companion that brings the complete
> [MeteorNOX DeepSeek Balance Whale](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)
> 0.4.3 experience to the Codex Desktop app.

**Current release:** `v0.5.2` · **Platform:** Windows 10/11 x64 · **Host:** Codex Desktop · **Plugin ID:** `api-balance-whale@personal`

## What this project is

This project is a Codex adaptation of MeteorNOX's original balance whale.

It uses the original MeteorNOX 0.4.3 frontend, artwork, animations, sounds,
menus, bubble editor and default bubble sequence directly. On the Codex side,
a dedicated Electron transparent companion provides window following, plugin
registration, local IPC, local ledgers and real data access.

### Model adaptation scope

- **Codex with DeepSeek API: fully adapted.** Supports real balance, observed
  daily spending, peak/off-peak schedule, token usage, per-turn usage and cache
  statistics.
- **Codex with an official ChatGPT account: runs, but subscription-quota
  display is not fully adapted.** The whale, interactions, audio and local
  token statistics work, and the backend can read Codex's five-hour/weekly
  quota data. The current original frontend does not automatically switch to a
  Codex subscription mode, so quota display still needs additional adaptation.
- **Codex with an OpenAI API key: runs, but account balance cannot be queried.**
  OpenAI has no public balance endpoint equivalent to DeepSeek's
  `/user/balance`, so only local tokens and estimated usage can be shown.
- **Middle-click shortcut:** currently fixed to the DeepSeek top-up page. With
  an official ChatGPT account or OpenAI API key, a future version should open
  the corresponding usage page or disable the shortcut for that mode.

The whale:

- follows the Codex window and hides/returns with it;
- shows the real balance of the API provider configured in Codex;
- can run as a Codex plugin with local MCP tools;
- keeps account balance, observed spending and token usage in local ledgers;
- uses local IPC and does not expose API keys;
- preserves the original whale appearance and interaction model.

The Codex shell adds only documented local enhancements to the original
frontend: automatic startup in the transparent companion page, fast bubble
transitions, and middle-click access to the DeepSeek top-up page.

[Quick start](#installation) · [Features](#highlights) · [Chinese README](README.zh-CN.md) · [Releases](https://github.com/BFLian/deepseek-whale-codex/releases)

## Highlights

- **Original visual experience**: MeteorNOX 0.4.3 artwork, typography, bubble
  shape, first-screen layout and random follow-up queue.
- **Sliding, snapping and mirroring**: drag the whale, snap it to configured
  edges/corners and mirror it on the left side.
- **Original configurable bubbles**: first and follow-up scenes, text/image/random
  modules, per-module typography and colors, bubble frames and click-advance
  mode.
- **Original audio and resources**: press/release sounds, task-end sounds,
  question/approval sounds, custom characters, GIF gallery and audio fragments.
- **DeepSeek balance and usage**: live API balance, observed daily spending,
  token statistics and provider-aware pricing schedule.
- **Codex integration**: plugin registration, window follow mode, local IPC,
  native Windows transparent regions and MCP tools.
- **Fast interaction**: bubble text appears in about 100 ms and scene changes
  wait about 40 ms.
- **Middle-click shortcut**: middle-click the whale to open
  `https://platform.deepseek.com/top_up`.

## Preview

<p align="center">
  <img src="assets/rua.gif" width="128" alt="Original animated whale from MeteorNOX">
</p>

The current default first bubble follows the original MeteorNOX 0.4.3 layout:

1. DeepSeek balance title
2. Account balance
3. Today's observed spending
4. Peak/off-peak badge
5. Peak/off-peak countdown

The second click uses the original random phrase or image queue instead of a
Codex-specific replacement.

## Installation

### Requirements

- Windows 10 or Windows 11 x64
- A Codex Desktop installation that supports local plugins and `codex plugin`
- Node.js 24 or newer with npm
- Internet access during first installation to download Electron

### Install from source

```powershell
git clone https://github.com/BFLian/deepseek-whale-codex.git
cd deepseek-whale-codex

# Read-only preflight
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\install-package.ps1 -CheckOnly

# Install the companion, plugin and Codex follow task
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\install-package.ps1
```

The installer creates a private rollback receipt under
`%LOCALAPPDATA%\CodexWhale\backups`. Installed code normally goes to
`%USERPROFILE%\plugins\api-balance-whale`, while user data stays in
`%USERPROFILE%\.codex\whale-widget`.

Open a new Codex chat after installation so the plugin, skill and MCP tools are
loaded.

## Usage

- Click the whale to show the first balance bubble.
- Click again to follow the original bubble queue.
- Drag the whale and release near an edge or corner to snap it.
- Right-click or use the original menu button to configure size, bubbles, audio,
  roles and other original widget options.
- Middle-click the whale to open the DeepSeek top-up page.
- Press the original global display/hide hotkey when configured.

## Architecture

| Area | Responsibility |
| --- | --- |
| `assets/whale-widget.js` | MeteorNOX 0.4.3 frontend with documented local patches |
| `assets/` | Original character, GIF, image and audio assets |
| `desktop/` | Electron transparent companion, Windows follow mode and native region guard |
| `runtime/` | Local IPC service, provider connection, ledgers, MCP and token statistics |
| `lib/` | Widget host, bubble storage, media validation and local resource APIs |
| `scripts/` | Installation, migration, audit and regression entry points |
| `docs/` | Localization notes, upstream-effect boundary and upstream Codex documentation |

## Privacy and data

- API credentials are read locally from the existing Codex provider
  configuration or environment variables.
- Secrets are not printed, copied into ledgers, or sent to unrelated services.
- Balance and token accounting are stored locally.
- The companion uses a loopback/private IPC transport and does not need a web
  account or hosted dashboard.
- The middle-click shortcut opens only the fixed DeepSeek top-up URL.

## Testing

The v0.5 line uses a curated suite because the original MeteorNOX frontend
replaced the earlier Codex-specific frontend:

```powershell
node scripts/test-codex-upstream.mjs
```

Current checks include:

- **596 compatible tests**
- **14/14 upstream audit self-tests**
- **Upstream frontend layer audit**
- bubble-save compatibility, persistence round trips, installer checks,
  accounting, MCP, security, native-window behavior and migration tests

See [docs/UPSTREAM-EFFECT.md](docs/UPSTREAM-EFFECT.md) for the exact frontend
boundary and [docs/CODEX-LOCALIZATION.md](docs/CODEX-LOCALIZATION.md) for the
Codex adaptation history.

## Known boundaries

- The main supported target is Windows Codex Desktop.
- The DSH-only multi-provider control panel is intentionally reduced in the
  Codex adapter; Codex itself remains the source of provider selection.
- Approval/question wait bubbles depend on host interaction events and are not
  currently generated for every Codex prompt.
- Manual DeepSeek balance correction UI and online update checks are compatibility
  placeholders rather than full DSH-host implementations.
- Original artwork and audio remain subject to the upstream as-is asset terms;
  they are not automatically covered by the MIT code license.

## Version history

| Version | Main change |
| --- | --- |
| `v0.1.0` | Codex companion compatibility profile and basic migration |
| `v0.2.0` | Safe legacy spending-ledger import |
| `v0.3.x` | Installable Electron companion, native follow and startup behavior |
| `v0.4.x` | Experimental local interaction customization and visual tuning |
| `v0.5.0` | Replaced local frontend with the original MeteorNOX 0.4.3 effect |
| `v0.5.1` | Fixed original bubble-editor save and persisted extra settings |
| `v0.5.2` | Added middle-click top-up shortcut and faster bubble transitions |

See [LOCAL_CHANGELOG.md](LOCAL_CHANGELOG.md) for full history.

## Credits and licenses

### Upstream projects

- [MeteorNOX/DeepSeek-Balance-Whale-Widget](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget) — original DSH whale, frontend, visual design and assets.
- [Yang-huai406/Codex-Whale-Public](https://github.com/Yang-huai406/Codex-Whale-Public) — Codex companion foundation and Windows native-shell work.
- [bones112624-crypto/deepseek-usage-whale](https://github.com/bones112624-crypto/deepseek-usage-whale) — earlier Windows/Codex usage-whale port used during local migration.

### License

The project code is released under the MIT License. Original artwork, GIFs and
audio are distributed under the upstream asset terms; see
[PROVENANCE.md](PROVENANCE.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

The project is an independent community adaptation and is not affiliated with
OpenAI, DeepSeek, MeteorNOX or the original asset creators.

## Support the project

If this companion makes your Codex desktop a little better, consider giving the
repository a star or sharing a screenshot with someone who uses Codex. Stars do
not change the software, but they make the project easier for other users to
discover.
