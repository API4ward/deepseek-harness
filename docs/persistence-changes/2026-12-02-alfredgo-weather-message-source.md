---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-02-alfredgo-weather-message-source

English | [中文](2026-12-02-alfredgo-weather-message-source.zh.md)

## Summary

Adds the `alfredgo-weather` message source for the weather context that the AlfredGo weather app places after a user message mentioning @weather.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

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
## Compatibility

Existing messages keep their source and meaning. The weather context is an ordinary user-role message with text content; its source adds the `alfredgo-weather` kind with the `mention` form and the optional time of the reading it shows. A reader without the weather plugin keeps the unknown source kind, as every consumer of message sources falls through unknown kinds, and reads the text, which states that it is a weather reading and contains the reading itself. The weather parameters and readings live in the `alfredgo_weather` storage domain, not in the Session log, so no reader derives state from these messages.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/alfredgo/alfredgo-weather: 13 tests passed, including a stored Session whose reopened events contain the `alfredgo-weather` mention source.

<a id="dev-note"></a>
## Dev Note

None.
