---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-11-28-agent-group-message-source

English | [中文](2026-11-28-agent-group-message-source.zh.md)

## Summary

Adds the `agent-group` message source for assignments, reports, and membership notices that the AlfredGo agent group service writes into member Sessions.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

```yaml persistence-change
schemaVersion: 1
id: 2026-11-28-agent-group-message-source
baseline: false
changes:
  - root: "event:agent/inbox/spliced"
    previous: "2026-11-24-todo-reminder-source"
    after: "a6381324079fc79f6db54f4fbbedd4dd737c5e84b577b668fd2211384189232c"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-11-24-todo-reminder-source"
    after: "9a24682dede1fca19ac96bdab858571385623d3702da61bb9bf323d1bb750aa1"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-11-24-todo-reminder-source"
    after: "74534b9e40eb8c5285de718c46a28aaa1c272b4a92db1c8900fc3923384226a8"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-11-24-todo-reminder-source"
    after: "b1008d602726c623461e2e6e8207f884bf7459e980c8da9b7ebbba25fb8e64df"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

Existing messages keep their source and meaning. A group message is an ordinary user-role message with text content; its source adds the `agent-group` kind with the `relay` form for an assignment or a report and the `notice` form for joining or leaving a group. A newer reader restores the group, assignment, and sender ids from the source. A reader without the group plugin keeps the unknown source kind, as every consumer of message sources falls through unknown kinds, and reads the text, which names the sender, the group, and the assignment in words. Groups and assignment state live in the `agent_group` storage domain, not in the Session log, so no reader derives state from these messages.

<a id="verification"></a>
## Verification

pnpm exec vitest run packages/alfredgo/alfredgo-agent-group packages/alfredgo/alfredgo-tool-agent-group: 27 tests passed, including a stored member Session whose reopened events contain the `agent-group` relay source.

<a id="dev-note"></a>
## Dev Note

None.
