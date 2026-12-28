# Token Stats for Orca

Track AI coding token usage by day and model in the Orca sidebar, using local agent logs or a read-only JSON snapshot.

[简体中文](#简体中文) · Orca 1.4.246+ · [MIT](LICENSE)

| Dark | Light |
| :---: | :---: |
| [![Dark dashboard with sample model usage and daily trend](assets/preview-dark.png)](assets/preview-dark.png) | [![Light dashboard with sample cache share and daily trend](assets/preview-light.png)](assets/preview-light.png) |

Both previews use fictional data. Click either image to enlarge it.

## Install

```sh
orca plugin install Aimark-dai/orca-token-stats
```

Review Orca's trusted-worker prompt, then run the approval command it prints. Open **Token Stats** in the sidebar. Direct installation works independently of the [Orca community catalog](https://github.com/stablyai/orca-community-plugins), which discovers repositories tagged `orca-plugin` and checks them automatically.

## Explore your usage

- Switch between **Today**, **Yesterday**, **7 days** and **All time**. Click a bar to inspect a day. Use `‹ YYYY-MM-DD ›` to step through dates or select one from the calendar.
- Compare the selected day with the previous day. The dashed line shows the mean when all seven days have records. The ring shows cache reads as a share of total tokens.
- Hover over a count for its exact value. USD estimates appear only when supplied by the source. They are separate from billing.
- The panel follows Orca's light or dark theme. Open the sliders menu to switch between English and Chinese or to select a configured source.

## Local sources

The default scanner looks for JSONL records under the operating system's home directory on Windows, macOS and Linux. No API key or build step is required.

| Source | Folder | Recognized records |
| --- | --- | --- |
| Claude Code | `~/.claude/projects` | Assistant messages with `message.usage` |
| Codex | `~/.codex/sessions` | `token_count`, `token_usage_record` or `usage` |
| Gemini and Antigravity | `~/.gemini`, `~/.antigravity` | Compatible `usage` or `usageMetadata` records |

Dates use the local calendar. Input, output, cache reads and cache writes are counted separately when available. Missing dates stay distinct from recorded zeros. Logs without stable IDs may overlap.

The first scan runs in the background. Refresh reuses unchanged files in memory. New files can take up to 30 seconds to appear. The scanner skips unsupported records and files over 1 GiB. The plugin runs with the current user's permissions, reads files locally and makes no network requests or disk writes.

## Optional JSON snapshot

Create `~/.config/orca-token-stats/config.json` outside the repository. Use UTF-8 and a local absolute path or a path beginning with `~/`.

```json
{
  "mode": "custom",
  "language": "en",
  "jsonPath": "~/usage/snapshot.json",
  "legacyOffsetTokens": 0,
  "legacyOffsetLabel": "Prior usage"
}
```

Use `auto` for local logs and `custom` for a current TokenRank-compatible snapshot. The snapshot needs an ISO `collectedAt` timestamp, `days` with `date` and `total`, and `ranges.today`. Ranges use `since` and `until` in YYYY-MM-DD format. Optional fields include `costUsd`, `nocache`, `cacheRead`, `cacheWrite` and `models` with `name` and `total`.

The panel uses reported `d7` and `all` totals. When all-time models are missing, details use `d90` if available. The optional offset affects only the custom all-time total. If the source already includes `manualAdjustment.tokens`, omit the offset or match it exactly to avoid double-counting.

## 简体中文

在 Orca 侧栏按日期、模型查看 AI 编程用量。默认扫描本机 Claude Code、Codex、Gemini 等工具的兼容日志，也支持自定义只读 JSON。上方两张预览图均使用虚构数据。

```sh
orca plugin install Aimark-dai/orca-token-stats
```

核对 Orca 显示的权限并按提示批准，打开侧栏 **Token Stats** 即可使用。社区插件库会自动检查带 `orca-plugin` 主题的仓库，直接安装无需等待收录。

- 切换今日、昨日、近 7 天或全部历史。点击柱子查看单日，使用 `‹ YYYY-MM-DD ›` 前后切换或打开日历。
- 圆环显示缓存读取量占总量的比例。七天记录齐全时显示均值线。美元估算仅在数据源提供时展示。
- 深浅主题跟随 Orca。点右上角设置切换中英文或已配置的数据源。
- 如需自定义来源，按上方示例在 `~/.config/orca-token-stats/config.json` 中设置 `jsonPath`，中文用 `"language": "zh"`。历史补计只影响自定义源的全部历史，源文件已有补计时请省略补计字段或填写相同值。
- 插件以当前用户权限在本机运行，只读文件，不联网，不写磁盘。首次扫描在后台进行，请勿公开个人日志或配置。
