---
description: "Switch AlfredGo agent groups on and off in Plugins."
kind: "package-bundle"
---

# @deepseek-ai/dsh-alfredgo-agent-group-bundle

English | [中文](README.zh.md)

## Summary

This bundle switches AlfredGo agent groups on in Plugins. It loads the [group service](../alfredgo-agent-group/README.md), the [group tools](../alfredgo-tool-agent-group/README.md), and the [group page](../alfredgo-client-agent-group/README.md). It ships switched off.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

In Web or Desktop, open **Plugins** and switch on **Agent groups**. **Groups** then appears in the sidebar. Switching it off removes the page and the tools; stored groups stay in the `agent_group` storage domain and return when it is switched on again.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation details — click to expand</summary>

[`cordis.patch.yml`](cordis.patch.yml) inserts the rows of the packages it loads. The installation offers the bundle through `OPTIONAL_BUNDLES` in [`dsh-official-bundles`](../../util/official-bundles/README.md); the [profile composer](../../boot/app-boot/README.md) applies the patch while the profile selects the bundle.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Group service](../alfredgo-agent-group/README.md)
- [Group tools](../alfredgo-tool-agent-group/README.md)
- [Group page](../alfredgo-client-agent-group/README.md)

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through the [group tools](../alfredgo-tool-agent-group/README.md#model-experience), which own the tools and the prompt section that member Sessions see.

#### KV Cache effect

The layer adds no request content directly; switching it on or off changes the tool list of member Sessions once.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- The icon has not been reviewed by a designer.

-----

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Maintainer context — click to expand</summary>

None.

</details>
