---
description: "DHS 客户端里的 AlfredGo 天气页面：最新读数、刷新时间和查询设置。"
kind: "package-reference"
---

# @deepseek-ai/dsh-alfredgo-client-weather

[English](README.md) | 中文

## 概述

这个浏览器插件给 DHS 客户端加上**天气**页面。页面展示[天气 app](../alfredgo-weather/README.zh.md) 的最新读数、读取时间和原因，以及下一次定时读取的时间。用户可以立即刷新，也可以修改地点和模块；agent 看到的是同一份读数和设置。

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

在**插件**中打开**天气**；[天气 bundle](../alfredgo-weather-bundle/README.zh.md) 把这个页面和天气服务一起加载。之后侧边栏导航里会出现**天气**。

### 读数

响应里有 `temperature` 和 `weather` 字段时，页面最上方显示它们，以及读数所用的地点。下面列出响应的其他所有字段：标量字段排成网格，每个嵌套对象单独成组，每个对象数组（例如逐日或逐小时预报）显示为表格。**全部字段**展开原始 JSON。页面不假定天气服务的字段名，所以新增或改名的字段也会显示出来。

### 刷新

**立即刷新**马上读取一次；读取进行时按钮不可用。读数下面的一行写明读取时间、读取来源（定时、用户、agent 或 `@weather` 提及），以及下一次定时读取的时间。读取失败时，失败原因显示在读数上方，读数保持上一次的内容。

### 提及天气

在输入框输入 `@` 时菜单里有**天气**；选中后写入 `@weather `，agent 随这条消息收到当前读数。

### 设置

**查询设置**编辑城市、行政区划代码、语言和五个模块。**保存并刷新**替换整组参数并用它读取一次。城市和代码都为空时按 Host 的 IP 地址定位。agent 修改设置后，表单会显示新的值。

-----

<a id="understand-the-implementation"></a>
## 了解实现

<details>
<summary>实现细节（点击展开）</summary>

[`src/client/index.ts`](src/client/index.ts) 挂载 Remote 命名空间 `weather`，把页面注册到 `main` 插槽，把导航入口注册到 `sidebar.panellist`，并在输入框的 `@` 菜单里加上 `@weather` 条目（[`src/client/mention-source.ts`](src/client/mention-source.ts)）；选中后插入纯文本，所以 Host 的提及处理不变。[`src/client/source.ts`](src/client/source.ts) 跟随服务的 `watch` 流（每次变化后发送完整快照），并把拒绝转换成本地化的提示。[`src/client/weather-view.ts`](src/client/weather-view.ts) 把任意 JSON 对象整理成头部、字段组和表格。

</details>

-----

<a id="further-exploration"></a>
## 延伸阅读

- [天气服务](../alfredgo-weather/README.zh.md)：定时读取、存储、工具和 `@weather` 提及。
- [客户端 UI 插槽](../../client/ui-slots/README.zh.md)：这个页面注册的插槽。

-----

<a id="model-experience"></a>
## 模型体验

间接影响，通过[天气服务](../alfredgo-weather/README.zh.md#model-experience)：页面展示并修改的读数和参数由它提供给模型。

#### KV Cache 影响

没有直接影响；天气服务说明它自己的影响。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- 字段名按天气服务的写法显示；页面没有为它们提供翻译后的标签。
- 一个表格最多显示十二列；每行的其余字段在**全部字段**里。
- 页面及其在客户端中的注册有基于假对象的单元测试；没有测试启动带这个页面的完整客户端。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文（点击展开）</summary>

`tests/weather-page.client.spec.tsx` 在 jsdom 中用英文词典渲染页面；`tests/source.client.spec.ts` 用假的 Remote 驱动快照数据源。

</details>
