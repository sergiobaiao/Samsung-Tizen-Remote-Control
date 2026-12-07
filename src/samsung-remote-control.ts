import { css, html, LitElement } from 'lit';
import { customElement } from 'lit/decorators.js';
import { HomeAssistant } from 'custom-card-helpers';

import "./editor";
import { HomeAssistantFixed, WindowWithCards } from "./types";
import { BUTTONS, CARD_TAG_NAME, CARD_VERSION, EDITOR_CARD_TAG_NAME, PLATFORM } from "./const";
import { computeEntityName } from "./entity-name";
import { getMediaPlayerEntitiesByPlatform } from "./utils";
import { amazonIcon, disneyIcon } from "./icons";
import { renderSimpleLayout, simpleLayoutStyles } from "./simple-layout";

const LOGOS = { amazon: amazonIcon, disney: disneyIcon };


const line1 = '  Samsung Tizen Remote Control Card  ';
const line2 = `  version: ${CARD_VERSION}  `;
/* eslint no-console: 0 */
console.info(
  `%c${line1}\n%c${line2}`,
  'color: orange; font-weight: bold; background: black',
  'color: white; font-weight: bold; background: dimgray',
);


// Allow this card to appear in the card chooser menu
const windowWithCards = window as unknown as WindowWithCards;
windowWithCards.customCards = windowWithCards.customCards || [];
windowWithCards.customCards.push({
    type: CARD_TAG_NAME,
    name: "Samsung Tizen Remote Control Card",
    preview: true,
    description: "Remote control card for Samsung Tizen TVs (samsungtv_smart)"
});


@customElement(CARD_TAG_NAME)
class SamsungRemoteControl extends LitElement {

    public hass!: HomeAssistant;
    public config!: any;
    public _show_keypad = false;
    private _holdTimer;
    private _holdRepeating = false;

    static getConfigElement() {
        return document.createElement(EDITOR_CARD_TAG_NAME);
    }

    public static getStubConfig(hass: HomeAssistantFixed) {
        let entities = getMediaPlayerEntitiesByPlatform(hass, PLATFORM);
        if (entities.length == 0) {
            entities = Object.keys(hass.entities).filter(e => e.startsWith("media_player."));
        }
        return {
            "type": `custom:${CARD_TAG_NAME}`,
            "entity": entities.length > 0 ? entities[0] : "media_player.samsung_tv",
        };
    }

    static get properties() {
        return {
            hass: {},
            config: {},
            _show_keypad: { state: true },
        };
    }

    render() {
        const stateObj = this.hass.states[this.config.entity];
        if (!stateObj) {
            return html`<ha-card><div class="warning">Entity not available: ${this.config.entity}</div></ha-card>`;
        }
        const colors = this.config.colors ?? {};
        const scale = this.config.dimensions?.scale ?? 1;
        const vars = [
            `--remotewidth: ${Math.round(scale * 260)}px`,
            `--remote-color: ${colors.background || "var(--ha-card-background, var(--card-background-color, white))"}`,
            `--remote-button-color: ${colors.buttons || "var(--secondary-background-color)"}`,
            `--remote-text-color: ${colors.text || "var(--primary-text-color)"}`,
            `--main-border-color: ${colors.border || "var(--primary-text-color)"}`,
            `--main-border-width: ${this.config.dimensions?.border_width ?? "1px"}`,
        ].join("; ");
        // The title shows Home Assistant's name for the TV unless `name` sets another one;
        // `show_name: false` hides it.
        const title = this.config.show_name !== false
            ? html`<div class="tv_title" style="color: ${this.config.tv_name_color ?? "var(--primary-text-color)"}">${computeEntityName(this.hass, this.config.entity, this.config.name)}</div>`
            : "";
        return html`
            <div class="card">
                ${this.config.layout === "simplified"
                    ? renderSimpleLayout(this, stateObj, vars, title)
                    : this._renderFullLayout(stateObj, vars, title)}
            </div>
        `;
    }

    _renderFullLayout(stateObj, vars: string, title) {
        const muted = stateObj.attributes.is_volume_muted === true;
        const keys = (ids: string[]) => ids.map((id) => this._key(id));

        return html`
                <div class="remote" style="${vars}">
                    ${title}
                    <div class="row3">
                        ${this._powerButton(stateObj, "key power")}
                        <span></span>
                        ${this._key("SOURCE")}
                    </div>
                    <div class="row3">
                        ${keys(["1", "2", "3", "4", "5", "6", "7", "8", "9", "DASH", "0", "PRECH"])}
                    </div>
                    <div class="row3 vol-ch">
                        <div class="rocker">
                            ${this._volumeButton("VOLUME_UP", "key")}
                            <span class="rocker-label">VOL</span>
                            ${this._volumeButton("VOLUME_DOWN", "key")}
                        </div>
                        <div class="column">
                            ${this._key("MUTE", muted ? "key muted" : "key")}
                            ${this._key("CH_LIST")}
                        </div>
                        <div class="rocker">
                            ${this._key("CHUP")}
                            <span class="rocker-label">CH</span>
                            ${this._key("CHDOWN")}
                        </div>
                    </div>
                    <div class="row4 apps">
                        ${keys(["NETFLIX", "PRIME_VIDEO", "DISNEY", "PLEX"])}
                    </div>
                    <div class="row3">
                        ${keys(["MEDIA_P", "MENU", "GUIDE"])}
                    </div>
                    <div class="row3 nav">
                        ${keys(["TOOLS", "UP", "INFO", "LEFT", "ENTER", "RIGHT", "RETURN", "DOWN", "EXIT"])}
                    </div>
                    <div class="row4">
                        ${keys(["RED", "GREEN", "YELLOW", "BLUE"])}
                    </div>
                    <div class="row4">
                        ${keys(["E_MANUAL", "PIP", "SPORTS", "STOP"])}
                    </div>
                    <div class="row4">
                        ${keys(["REWIND", "PLAY", "PAUSE", "FF"])}
                    </div>
                </div>
        `;
    }

    // `look` replaces the default icon/label of BUTTONS (used by the simplified layout);
    // a user's icon override still wins.
    _content(id: string, look?: { icon?: string; label?: string }) {
        const icon = this._getIcon(id, (look ? look.icon : BUTTONS[id].icon) ?? "");
        return LOGOS[icon] ? LOGOS[icon]() : icon ? html`<ha-icon icon="${icon}"></ha-icon>` : look?.label ?? BUTTONS[id].label;
    }

    _key(id: string, className = "key", baseStyle = "", look?: { icon?: string; label?: string }) {
        const definition = BUTTONS[id];
        return html`<button class="${className}" title="${definition.name}"
                        style="${this._getButtonStyle(id, `${baseStyle} ${definition.style ?? ""}`.trim())}"
                        @click=${() => this._press(id)}>${this._content(id, look)}</button>`;
    }

    // onStyle: how the button looks while the TV is on.
    _powerButton(stateObj, className: string, onStyle = "background-color: #d32f2f; color: white;") {
        const isOff = ['off', 'unavailable'].includes(stateObj.state);
        return html`<button class="${className}" title="Power"
                        style="${this._getButtonStyle("POWER", isOff ? "" : onStyle)}"
                        @click=${() => isOff ? this._media_player_turn_on(this.config.mac) : this._media_player_service("POWER", "turn_off")}>${this._content("POWER")}</button>`;
    }

    // Volume buttons repeat while held, with mouse or touch.
    _volumeButton(id: "VOLUME_UP" | "VOLUME_DOWN", className: string, baseStyle = "") {
        const service = id.toLowerCase();
        return html`<button class="${className}" id="${id === "VOLUME_UP" ? "plusButton" : "minusButton"}" title="${BUTTONS[id].name}"
                        style="${this._getButtonStyle(id, baseStyle)}"
                        @mousedown=${(e) => this._holdStart(service, e)} @touchstart=${(e) => this._holdStart(service, e)}
                        @mouseup=${() => this._holdEnd(service)} @touchend=${() => this._holdEnd(service)}>${this._content(id)}</button>`;
    }

    _volumeCall(service: string) {
        this.callServiceFromConfig(service.toUpperCase(), `media_player.${service}`, {
            entity_id: this.config.entity,
        });
    }

    _holdStart(service: string, event: Event) {
        if (event.type === "touchstart") event.preventDefault();
        this._holdRepeating = false;
        this._holdTimer = setTimeout(() => {
            this._holdRepeating = true;
            this._volumeCall(service);
            this._holdTimer = setInterval(() => this._volumeCall(service), 100);
        }, 500);
    }

    _holdEnd(service: string) {
        clearTimeout(this._holdTimer);
        clearInterval(this._holdTimer);
        if (!this._holdRepeating) this._volumeCall(service);
    }

    // samsungtv_smart takes both remote keys (send_key) and app launches (app) through
    // play_media. `keys.<ID>.code` / `.app` replace the key or app id; `service` replaces the call.
    _press(id: string) {
        const definition = BUTTONS[id];
        const override = this.config.keys?.[id];
        this.callServiceFromConfig(id, "media_player.play_media", {
            entity_id: this.config.entity,
            ...(definition.app
                ? { media_content_type: "app", media_content_id: override?.app || definition.app }
                : { media_content_type: "send_key", media_content_id: override?.code || definition.code }),
        });
    }

    _media_player_turn_on(mac) {
        if (this.config.mac) {
            const data: Record<string, unknown> = { mac: mac };
            if (this.config.broadcast_address) {
                data.broadcast_address = this.config.broadcast_address;
            }
            if (this.config.broadcast_port != null && this.config.broadcast_port !== '') {
                data.broadcast_port = this.config.broadcast_port;
            }
            this.hass.callService("wake_on_lan", "send_magic_packet", data);
        } else {
            this._media_player_service("POWER", "turn_on");
        }
    }

    _media_player_service(button, service) {
        this.callServiceFromConfig(button, `media_player.${service}`, {
            entity_id: this.config.entity,
        });
    }

    setConfig(config) {
        if (!config.entity) {
            throw new Error("Invalid configuration");
        }
        this.config = config;
    }

    getCardSize() {
        return 15;
    }

    callServiceFromConfig(key: string, service: string, serviceData: Record<string, any>) {
        let serviceToUse = service;
        let serviceDataToUse = serviceData;
        const keyConfig = this.config.keys?.[key];
        const customService = typeof keyConfig?.service === "string" ? keyConfig.service.trim() : "";
        if (customService) {
            serviceToUse = customService;
            serviceDataToUse = keyConfig.data;
        }
        this.hass.callService(
          serviceToUse.split(".")[0],
          serviceToUse.split(".")[1],
          serviceDataToUse
        );
    }

    _getIcon(key: string, defaultIcon: string): string {
        return this.config.keys?.[key]?.icon || defaultIcon;
    }

    _getButtonStyle(key: string, defaultStyle: string): string {
        return `${defaultStyle} ${this.config.keys?.[key]?.style || ""}`.trim();
    }

    static get styles() {
        return [simpleLayoutStyles, css`
          .card {
            display: flex;
            justify-content: center;
          }
          .remote {
            box-sizing: border-box;
            width: calc(var(--remotewidth) * 1.15);
            padding: calc(var(--remotewidth) / 13);
            display: flex;
            flex-direction: column;
            gap: calc(var(--remotewidth) / 26);
            background-color: var(--remote-color);
            color: var(--remote-text-color);
            border: var(--main-border-width) solid var(--main-border-color);
            border-radius: calc(var(--remotewidth) / 7.5);
          }
          .tv_title {
            width: fit-content;
            margin: auto;
            padding: calc(var(--remotewidth) / 52) calc(var(--remotewidth) / 26);
            border-radius: calc(var(--remotewidth) / 10);
            background-color: var(--remote-button-color);
          }
          .row3, .row4 {
            display: grid;
            gap: calc(var(--remotewidth) / 26);
          }
          .row3 { grid-template-columns: repeat(3, 1fr); }
          .row4 { grid-template-columns: repeat(4, 1fr); }
          .key {
            height: calc(var(--remotewidth) / 7);
            min-width: 0;
            padding: 0;
            border: none;
            border-radius: calc(var(--remotewidth) / 40);
            background-color: var(--remote-button-color);
            color: var(--remote-text-color);
            font-size: calc(var(--remotewidth) / 18);
            font-weight: bold;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .row4 .key {
            height: calc(var(--remotewidth) / 9);
            font-size: calc(var(--remotewidth) / 24);
          }
          .apps .key { border-radius: calc(var(--remotewidth) / 10); }
          .apps svg { height: 70%; width: 70%; }
          .apps ha-icon {
            display: flex;
            --mdc-icon-size: calc(var(--remotewidth) / 13);
          }
          .key:active { filter: brightness(0.8); }
          .key:focus { outline: 0; }
          .power {
            width: calc(var(--remotewidth) / 6);
            height: calc(var(--remotewidth) / 6);
            border-radius: 50%;
          }
          .rocker, .column {
            display: flex;
            flex-direction: column;
            gap: calc(var(--remotewidth) / 26);
          }
          .rocker {
            border-radius: calc(var(--remotewidth) / 40);
            background-color: var(--remote-button-color);
          }
          .rocker .key { height: calc(var(--remotewidth) / 7); }
          .rocker-label {
            text-align: center;
            font-weight: bold;
          }
          .column .key { flex: 1; }
          .muted { color: var(--error-color, red); }
          .warning {
            padding: 16px;
            color: var(--error-color, red);
          }
        `];
    }
}
