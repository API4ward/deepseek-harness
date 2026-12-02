---
description: "Switch the AlfredGo weather app on and off in Plugins."
kind: "package-bundle"
---

# @deepseek-ai/dsh-alfredgo-weather-bundle

English | [中文](README.zh.md)

## Summary

This bundle switches the AlfredGo weather app on in Plugins. It loads the [weather service](../alfredgo-weather/README.md) and the [weather page](../alfredgo-client-weather/README.md). It ships switched off.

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

In Web or Desktop, open **Plugins** and switch on **Weather**. **Weather** then appears in the sidebar, and agents get `weather_read`, `weather_set_params`, and the `@weather` mention. Switching it off removes them; the stored parameters and reading stay in the `alfredgo_weather` storage domain.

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

- [Weather service](../alfredgo-weather/README.md)
- [Weather page](../alfredgo-client-weather/README.md)

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through the [weather service](../alfredgo-weather/README.md#model-experience), which owns the tools and the `@weather` context.

#### KV Cache effect

The layer adds no request content directly; switching it on or off changes every Agent's tool list once.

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
