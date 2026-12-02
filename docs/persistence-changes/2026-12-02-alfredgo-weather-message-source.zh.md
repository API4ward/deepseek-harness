---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-02-alfredgo-weather-message-source

[English](2026-12-02-alfredgo-weather-message-source.md) | 中文

## 概述

新增消息来源 `alfredgo-weather`，用于 AlfredGo 天气 app 在提到 @weather 的用户消息之后放入的天气上下文。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

```yaml persistence-change
schemaVersion: 1
id: 2026-12-02-alfredgo-weather-message-source
baseline: false
changes:
  - root: "event:agent/inbox/spliced"
    previous: "2026-11-28-agent-group-message-source"
    after: "8ba0d8eb63d63111cdf762643395cad84b35ef04e1bd48e3bb9ac73bf96e99f9"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-11-28-agent-group-message-source"
    after: "c0d7ee57b030431f262b2a82cff287f101c484ffa8ea6fa8cd0bff0140577a10"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-11-28-agent-group-message-source"
    after: "23dcc0833d39f8c171e7fec27a00f426834f1b835450e797b0edb451468dd10f"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-11-28-agent-group-message-source"
    after: "6f25bda19c6eeddb980a2bab479561622cb02d4a5061dd23544dc8535cc6dd66"
    decision: same-version
```

<a id="compatibility"></a>
## 兼容性

已有消息的来源和含义不变。天气上下文是一条只有文字内容的普通用户角色消息；它的来源新增 `alfredgo-weather` 种类，形式为 `mention`，可选地带有所示读数的时间。没有天气插件的读取方保留这个未知的来源种类（所有消息来源的使用方都会放过未知种类），并读取文字；文字说明这是一份天气读数，并包含读数本身。天气参数和读数保存在存储域 `alfredgo_weather` 里，不在会话日志里，所以没有读取方从这些消息推导状态。

<a id="verification"></a>
## 验证

pnpm exec vitest run packages/alfredgo/alfredgo-weather：13 个测试通过，其中一个测试重新打开已保存的会话，其事件包含 `alfredgo-weather` 提及来源。

<a id="dev-note"></a>
## 开发备注

无。
