---
description: "AlfredGo weather page in the DHS client: the latest reading, its refresh schedule, and the query settings."
kind: "package-reference"
---

# @deepseek-ai/dsh-alfredgo-client-weather

English | [中文](README.zh.md)

## Summary

This browser plugin adds the **Weather** page to the DHS client. It shows the latest reading of the [weather app](../alfredgo-weather/README.md), when it was taken and why, and when the next scheduled fetch runs. The user can fetch at once and change the location and modules; agents see the same reading and settings.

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

Switch on **Weather** in **Plugins**; the [weather bundle](../alfredgo-weather-bundle/README.md) loads this page with the weather service. **Weather** then appears in the sidebar navigation.

### The reading

The page leads with the `temperature` and `weather` fields when the response has them, and the location the reading used. Below it lists every other field of the response: scalar fields in a grid, each nested object as its own group, and each array of objects, such as a daily or hourly forecast, as a table. **All fields** opens the raw JSON. The page does not assume the weather service's field names, so a new or renamed field still appears.

### Refreshing

**Refresh now** fetches at once; it is disabled while a fetch runs. The line under the reading says when it was fetched, whether by the schedule, the user, an agent, or an `@weather` mention, and when the next scheduled fetch runs. A failed fetch shows its reason above the reading, which stays the previous one.

### Mentioning the weather

Typing `@` in the composer offers **Weather**; picking it writes `@weather `, and the agent then receives the current reading with that message.

### Settings

**Query settings** edits the city, the division code, the language, and the five modules. **Save and refresh** replaces the whole parameter set and fetches with it. An empty city and code locate by the Host's IP address. When an agent changes the settings, the form shows the new values.

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

[`src/client/index.ts`](src/client/index.ts) mounts the `weather` Remote namespace and registers the page on the `main` slot and its navigation entry on `sidebar.panellist`, and adds the `@weather` entry to the composer's `@` menu ([`src/client/mention-source.ts`](src/client/mention-source.ts)); picking it inserts plain text, so the Host's mention handling applies unchanged. [`src/client/source.ts`](src/client/source.ts) follows the service's `watch` stream, which sends a complete snapshot after every change, and turns refusals into localized messages. [`src/client/weather-view.ts`](src/client/weather-view.ts) arranges any JSON object into the headline, field groups, and tables.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [Weather service](../alfredgo-weather/README.md) — schedule, storage, tools, and the `@weather` mention.
- [Client UI slots](../../client/ui-slots/README.md) — the slots this page registers on.

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through the [weather service](../alfredgo-weather/README.md#model-experience), whose readings and parameters this page shows and changes.

#### KV Cache effect

No direct effect; the weather service documents its own.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- Field names are shown as the weather service writes them; the page has no translated labels for them.
- A table shows at most twelve columns; further fields of each row are in **All fields**.
- The page and its registration in the client have unit tests over fakes; no test boots the whole client with it.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

`tests/weather-page.client.spec.tsx` renders the page in jsdom with the English dictionary; `tests/source.client.spec.ts` drives the snapshot source over a fake Remote.

</details>
