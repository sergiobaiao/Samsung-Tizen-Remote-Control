# Samsung Tizen Remote Control

A Home Assistant Lovelace card that works like a Samsung Tizen TV remote. It controls TVs through the [`samsungtv_smart`](https://github.com/ollo69/ha-samsungtv-smart) custom integration.

The card is a fork of [madmicio/LG-WebOS-Remote-Control](https://github.com/madmicio/LG-WebOS-Remote-Control).

![Full layout (left) and simplified layout (right)](docs/screenshot.png)

## Requirements

- The `samsungtv_smart` integration, with the TV set up in it.

## Install

### HACS (custom repository)

1. In HACS, open the menu > **Custom repositories**. Add `https://github.com/sergiobaiao/Samsung-Tizen-Remote-Control` with the type **Dashboard**.
2. Install **Samsung Tizen Remote Control**. HACS downloads `samsung-remote-control.js` from the latest GitHub release and registers it as a dashboard resource.

### Manual

1. Download `samsung-remote-control.js` from the [latest release](https://github.com/sergiobaiao/Samsung-Tizen-Remote-Control/releases/latest), or build it with `npm install` and `npm run build` (output in `dist/`).
2. Copy it to `config/www/`.
3. Add it as a dashboard resource:

```yaml
resources:
  - url: /local/samsung-remote-control.js?v=1
    type: module
```

Home Assistant caches dashboard resources, and a hard refresh is not enough. After replacing the file, increase the `?v=` number.

## Releases

Publishing a GitHub release builds the card and attaches `samsung-remote-control.js` to it (`.github/workflows/release.yml`). The release tag becomes the version shown in the browser console.

## Configuration

```yaml
type: custom:samsung-remote-control
entity: media_player.tv_master
```

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `entity` | string | **Required** | `media_player` entity of the `samsungtv_smart` integration. |
| `layout` | string | `full` | `full`: the Samsung remote layout. `simplified`: the original LG card's layout (round d-pad, 123 keypad toggle, app row, volume/channel rockers, media keys). |
| `name` | string / object / list | | TV title. Without it, the card shows Home Assistant's name for the TV. On Home Assistant 2026.4 and later it can be built from the entity, device, area and floor names (see below). |
| `show_name` | boolean | `true` | `false` hides the title. |
| `tv_name_color` | string | | CSS color of the title. |
| `colors` | object | | `buttons`, `text`, `background` and `border` CSS colors. |
| `dimensions` | object | | `scale` (0.5 to 1.5) and `border_width` (for example `2px`). |
| `mac` | string | | Optional. When set, the power button sends Wake-on-LAN from the card. When not set, it calls `media_player.turn_on` and the integration turns the TV on with its own method (WOL or SmartThings). |
| `broadcast_address` | string | | Optional Wake-on-LAN destination, used with `mac`. |
| `broadcast_port` | number | `9` | Optional Wake-on-LAN UDP port, used with `mac`. |
| `keys` | object | | Per-button overrides (see below). |

### Dynamic TV names

```yaml
name:
  - type: area
  - type: text
    text: "-"
  - type: entity
```

Supported name parts are `entity`, `device`, `parent_device`, `area`, `floor` and `text`. On versions before 2026.4, a composed name falls back to the entity's friendly name.

## Buttons

The layout follows the physical Samsung remote. Each button sends its key with `media_player.play_media` (`media_content_type: send_key`). The exceptions are power, which calls `media_player.turn_on` or `turn_off`, and volume + and −, which call `media_player.volume_up` and `volume_down` and repeat while held.

| ID | Key code | ID | Key code |
| --- | --- | --- | --- |
| `SOURCE` | `KEY_SOURCE` | `TOOLS` | `KEY_TOOLS` |
| `0`–`9` | `KEY_0`–`KEY_9` | `INFO` | `KEY_INFO` |
| `DASH` | `KEY_PLUS100` ⚠ | `UP` `DOWN` `LEFT` `RIGHT` | `KEY_UP` … |
| `PRECH` | `KEY_PRECH` | `ENTER` | `KEY_ENTER` |
| `MUTE` | `KEY_MUTE` | `RETURN` | `KEY_RETURN` |
| `CH_LIST` | `KEY_CH_LIST` | `EXIT` | `KEY_EXIT` |
| `CHUP` / `CHDOWN` | `KEY_CHUP` / `KEY_CHDOWN` | `RED` `GREEN` `YELLOW` | `KEY_RED` … |
| `MEDIA_P` | `KEY_W_LINK` ⚠ | `BLUE` | `KEY_BLUE` (some TVs use `KEY_CYAN`) |
| `MENU` | `KEY_MENU` | `E_MANUAL` | `KEY_EMANUAL` ⚠ |
| `GUIDE` | `KEY_GUIDE` | `PIP` | `KEY_PIP_ONOFF` |
| `STOP` `PLAY` `PAUSE` | `KEY_STOP` … | `SPORTS` | `KEY_SPORTS` ⚠ |
| `REWIND` / `FF` | `KEY_REWIND` / `KEY_FF` | `POWER`, `VOLUME_UP`, `VOLUME_DOWN` | media_player services |

A row of app buttons sits below the volume and channel keys. Each one launches its Tizen app ID with `media_player.play_media` (`media_content_type: app`). The ID does not have to be in the integration's app list.

| ID | App ID |
| --- | --- |
| `NETFLIX` | `11101200001` |
| `PRIME_VIDEO` | `3201512006785` |
| `DISNEY` | `3201901017640` |
| `PLEX` | `3201512006963` ⚠ |

⚠ These codes and IDs are not in the integration's key list and have not been confirmed on a TV. Supported keys also vary by model. If a button does nothing, set its `code` (see below).

The simplified layout uses the same button IDs and adds `HOME` (`KEY_HOME`) and `REC` (`KEY_REC`). It leaves out the number row's `-` and `PRE-CH`, the color keys, and `MEDIA_P`, `GUIDE`, `TOOLS`, `E_MANUAL`, `PIP` and `SPORTS`; the 123 button shows the digits.

## Button overrides

Use the editor's **Overrides** section or `keys` in YAML. Each button ID accepts:

| Property | Description |
| --- | --- |
| `app` | For app buttons: app ID (or an app name from the integration's app list) to launch instead of the default one. |
| `code` | Key code to send instead of the default one, for example `KEY_CYAN`. Codes can be chained with `+`, with an optional delay in ms (`KEY_SOURCE+500+KEY_ENTER`). |
| `service` | A Home Assistant service to call instead, for example `script.movie_mode`. |
| `data` | Data for `service`. It replaces the card's data completely; leave it out for services that need none. |
| `icon` | Material Design icon, for example `mdi:lightbulb`. |
| `style` | Inline CSS added to the button, for example `"color: green;"`. |

```yaml
type: custom:samsung-remote-control
entity: media_player.tv_master
keys:
  BLUE:
    code: KEY_CYAN
  SPORTS:
    service: script.football_mode
  VOLUME_UP:
    service: media_player.volume_up
    data:
      entity_id: media_player.soundbar
  VOLUME_DOWN:
    service: media_player.volume_down
    data:
      entity_id: media_player.soundbar
```

## Development

```bash
npm install
npm start      # watch build, serves dist/ on port 5000
npm run build
npm test
```
