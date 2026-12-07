# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Home Assistant Lovelace custom card (`custom:samsung-remote-control`) written in TypeScript with Lit, bundled into the single file `dist/samsung-remote-control.js`. It is a remote for Samsung Tizen TVs that use the custom integration `samsungtv_smart` (ollo69/ha-samsungtv-smart). It is a fork of `madmicio/LG-WebOS-Remote-Control`, which is now the `upstream` remote. `origin` is `sergiobaiao/Samsung-Tizen-Remote-Control`, whose default branch is `main`. The layout copies the user's physical Samsung remote; the reference photo is `original_remote.webp`.

## Commands

```bash
npm install
npm run build      # rollup (minified via terser) + stamp version into dist/samsung-remote-control.js
npm start          # rollup --watch, serves ./dist on http://0.0.0.0:5000 (CORS open) for loading into a live HA
npm test           # node --test test/regressions.test.cjs
node --test --test-name-pattern "code override" test/regressions.test.cjs   # run a single test by name
```

There is no lint script and `tsconfig.json` has `noEmit` with `strict: false`; rollup's typescript plugin does the type check during build.

`CARD_VERSION` in `src/const.ts` holds `@CARD_VERSION_PLACEHOLDER@`, which `npm run add-version` replaces in the built file with `package.json`'s version. The release workflow sets the version from the GitHub release tag.

## Architecture

- `src/const.ts`: `BUTTONS` is the only place buttons are defined. Each entry has an ID, which is also its key in `keys` overrides, plus its display name, `KEY_*` code, label or icon, and default style. The editor's override list is built from it. Codes marked `unverified` are guesses that are not in the integration's key list.
- `src/samsung-remote-control.ts`: the card. `render()` lays out rows of button IDs in the physical remote's order, and `_key(id)` renders one button from `BUTTONS`.
- `src/simple-layout.ts`: `layout: simplified`, a port of the original LG card's layout and CSS (every rule scoped under `.page`). It builds its buttons with the card's `_key`, `_powerButton` and `_volumeButton`, so overrides behave the same in both layouts. Where the LG card used a different icon or label, it passes a `look` to `_key`.
- `src/icons.ts`: Prime Video and Disney+ SVG logos, used when a button's icon is `amazon` or `disney`.
- `src/editor.ts`: the visual editor. Every change dispatches `config-changed` with a new config object and never mutates the received config or nested objects; tests check this.
- `src/entity-name.ts`: resolves the `name` option. It uses `hass.formatEntityName` only on HA >= 2026.4 when that helper exists; otherwise it falls back to `friendly_name`.
- `src/utils.ts`: `getMediaPlayerEntitiesByPlatform`, used with `PLATFORM` (`samsungtv_smart`) for the stub config and the editor's entity list.

### Service routing

All presses go through `callServiceFromConfig(id, defaultService, defaultData)`. If `keys[ID].service` is set, it replaces both the service and the data; the data then comes only from `keys[ID].data`. The icon and style overrides only change how the button looks.

- Most buttons: `_press(id)` calls `media_player.play_media` with `media_content_type: "send_key"` and `media_content_id` = `keys[ID].code` or `BUTTONS[ID].code`.
- App buttons (entries with `app`): `_press(id)` sends `media_content_type: "app"` with `keys[ID].app` or `BUTTONS[ID].app`. samsungtv_smart launches a raw Tizen app ID even when it is not in the integration's `app_list`; an app name is resolved only when it is.
- `POWER`: calls `media_player.turn_on` or `turn_off` depending on the entity's state. If `mac` is configured, it sends `wake_on_lan.send_magic_packet` from the card instead.
- `VOLUME_UP` / `VOLUME_DOWN`: call `media_player.volume_up` / `volume_down`. Lit event bindings (`_holdStart` / `_holdEnd`) make them repeat while held, with mouse or touch, so they keep working after a layout switch re-renders them.

### samsungtv_smart facts (checked on the user's install, integration v0.14.5)

- The entity platform is `samsungtv_smart`. Each TV has a `media_player.*` and a `remote.*` entity, and `remote.send_command` uses the same `send_key` path.
- `send_key` accepts chains (`KEY_A+KEY_B`), delays between keys (`KEY_A+500+KEY_B`) and holds (`"KEY_X, <ms>"`). Supported keys vary by TV model.
- The integration's own code sends `KEY_BLUE`, while its docs list `KEY_CYAN`.
- Confirmed on the TV: `-`, MEDIA.P, Football mode and D (blue) do nothing with their current codes; E-MANUAL works. The user accepted leaving them as they are.
- The integration has nothing equivalent to webOS sound output or channel-number services.
- The user's HA config is at `Y:\hass`; read `.storage/core.entity_registry` and `custom_components/samsungtv_smart` there to check facts. Entities from the `samsung_infrared` platform belong to a different integration.

### Tests

`test/regressions.test.cjs` uses no browser and no bundle. It transpiles `src/*.ts` with `typescript`, runs them in `node:vm`, and mocks only:
- `lit`: `html` and `css` become plain template objects, and `LitElement` is a bare `EventTarget`.
- `customElements`, `CustomEvent`, and timers (fake, driven by `advance(ms)`).

Fixtures record `hass.callService` calls. Two consequences:
- Source files may import only `lit`, `lit/decorators.js` or relative modules. Any other import throws `Unexpected runtime dependency`.
- Rendering is checked by flattening templates into strings, so assertions match markup text, for example the button order taken from `title` attributes.

`ha-icon` and theme variables exist only inside HA. To check the layout visually, load `dist/` in a page that has a stub `ha-icon` and a mock `hass` object.

When testing in the user's HA, the resource `/local/samsung-remote-control.js` stays cached even after Ctrl+F5. Two ways around it:
- On the local network (http), point the resource at the `npm start` dev server (`http://<PC IP>:5000/...`), which sends `Cache-Control: no-store`.
- Otherwise, bump a `?v=N` query on the resource URL.
