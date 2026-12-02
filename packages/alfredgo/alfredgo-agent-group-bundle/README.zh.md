---
description: "在插件设置中开关 AlfredGo 组群。"
kind: "package-bundle"
---

# @deepseek-ai/dsh-alfredgo-agent-group-bundle

[English](README.md) | 中文

## 概述

这个 bundle 用于在插件设置中开启 AlfredGo 组群。它加载[组群服务](../alfredgo-agent-group/README.zh.md)、[组群工具](../alfredgo-tool-agent-group/README.zh.md)和[组群页面](../alfredgo-client-agent-group/README.zh.md)。默认关闭。

## 目录

- [使用这个包](#use-this-package)
- [了解实现](#understand-the-implementation)
- [延伸阅读](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用这个包

在 Web 或桌面端打开**插件**，打开**组群**。侧边栏随后出现**组群**。关闭后页面和工具消失；已保存的组群留在存储域 `agent_group` 里，再次打开时恢复。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节（点击展开）</summary>

[`cordis.patch.yml`](cordis.patch.yml) 插入它加载的各个包的行。安装包通过 [`dsh-official-bundles`](../../util/official-bundles/README.zh.md) 的 `OPTIONAL_BUNDLES` 提供这个 bundle；profile 选中它时，[profile 组合器](../../boot/app-boot/README.zh.md)应用这个 patch。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [组群服务](../alfredgo-agent-group/README.zh.md)
- [组群工具](../alfredgo-tool-agent-group/README.zh.md)
- [组群页面](../alfredgo-client-agent-group/README.zh.md)

-----

<a id="model-experience"></a>
## 模型体验

间接影响，通过[组群工具](../alfredgo-tool-agent-group/README.zh.md#model-experience)：成员会话看到的工具和系统提示段由它提供。

#### KV Cache 影响

这一层不直接加入请求内容；开关它会让成员会话的工具列表变化一次。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- 图标还没有经过设计师审阅。

-----

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文（点击展开）</summary>

无。

</details>
