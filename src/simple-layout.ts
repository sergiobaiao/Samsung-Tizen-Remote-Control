import { css, html } from "lit";

// The `layout: simplified` option: the original LG card's layout, with Samsung keys.
// Buttons come from the card so overrides, key codes and volume repeat behave the same
// in both layouts; `look` gives the LG card's icon or label where it differs.

const CHEVRON = (direction: string) => ({ icon: `mdi:chevron-${direction}` });
const TRANSPARENT = "background-color: transparent;";
const TOP_ROUND = "border-radius: 50% 50% 0px 0px; margin: 0px auto; height: 100%;";
const BOTTOM_ROUND = "border-radius: 0px 0px 50% 50%; margin: 0px auto; height: 100%;";

export function renderSimpleLayout(card, stateObj, vars: string, title) {
    const muted = stateObj.attributes.is_volume_muted === true;
    const media = (id: string, look?) => card._key(id, "btn-flat flat-low ripple", "", look);
    return html`
        <div class="page" style="${vars}">
            ${title}
            <div class="grid-container-power">
                ${card._key("CH_LIST", "btn-flat flat-high ripple", "", { icon: "mdi:format-list-numbered" })}
                ${card._powerButton(stateObj, "btn ripple", "color: red;")}
                <button class="btn-flat flat-high ripple" title="Keypad" @click=${() => card._show_keypad = !card._show_keypad}>123</button>
            </div>
            ${card._show_keypad ? html`
                <div class="grid-container-keypad">
                    ${["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((id) => card._key(id, "btn-keypad ripple"))}
                    <span></span>
                    ${card._key("0", "btn-keypad ripple")}
                    <span></span>
                </div>
            ` : html`
                <div class="grid-container-cursor">
                    <div class="shape">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 79"><path d="m 30 15 a 10 10 0 0 1 20 0 a 15 15 0 0 0 15 15 a 10 10 0 0 1 0 20 a 15 15 0 0 0 -15 15 a 10 10 0 0 1 -20 0 a 15 15 0 0 0 -15 -15 a 10 10 0 0 1 0 -20 a 15 15 0 0 0 15 -15" fill="var(--remote-button-color)" stroke="#000000" stroke-width="0" /></svg>
                    </div>
                    ${card._key("MENU", "btn ripple item_menu", "", { icon: "mdi:cog" })}
                    ${card._key("UP", "btn ripple item_up", TRANSPARENT, CHEVRON("up"))}
                    ${card._key("SOURCE", "btn ripple item_input", "", { icon: "mdi:import" })}
                    ${card._key("LEFT", "btn ripple item_left", TRANSPARENT, CHEVRON("left"))}
                    ${card._key("ENTER", "ok_button ripple item_ok", "border: solid 2px var(--remote-color);", { label: "OK" })}
                    ${card._key("RIGHT", "btn ripple item_right", TRANSPARENT, CHEVRON("right"))}
                    ${card._key("RETURN", "btn ripple item_back", "", { icon: "mdi:undo-variant" })}
                    ${card._key("DOWN", "btn ripple item_down", TRANSPARENT, CHEVRON("down"))}
                    ${card._key("EXIT", "btn ripple item_exit")}
                </div>
            `}
            <div class="grid-container-source">
                ${["NETFLIX", "PRIME_VIDEO", "DISNEY", "PLEX"].map((id) => card._key(id, "btn_source ripple"))}
            </div>
            <div class="grid-container-volume-channel-control">
                ${card._volumeButton("VOLUME_UP", "btn ripple", TOP_ROUND)}
                ${card._key("HOME", "btn-flat flat-high ripple", "margin-top: 0px; height: 50%;")}
                ${card._key("CHUP", "btn ripple", TOP_ROUND)}
                <div class="btn static"><ha-icon icon="${muted ? "mdi:volume-off" : "mdi:volume-high"}"></ha-icon></div>
                ${card._key("MUTE", "btn ripple", `height: 100%;${muted ? " color: red;" : ""}`, { icon: "mdi:volume-mute" })}
                <div class="btn static"><ha-icon icon="mdi:parking"></ha-icon></div>
                ${card._volumeButton("VOLUME_DOWN", "btn ripple", BOTTOM_ROUND)}
                ${card._key("INFO", "btn-flat flat-high ripple", "margin-bottom: 0px; height: 50%;", { icon: "mdi:information-variant" })}
                ${card._key("CHDOWN", "btn ripple", BOTTOM_ROUND)}
            </div>
            <div class="grid-container-media-control">
                ${media("PLAY")}
                ${media("PAUSE")}
                ${media("STOP")}
                ${media("REWIND", { icon: "mdi:skip-backward" })}
                ${media("REC")}
                ${media("FF", { icon: "mdi:skip-forward" })}
            </div>
        </div>
    `;
}

// Ported from the LG card's stylesheet; every rule is scoped to `.page`.
export const simpleLayoutStyles = css`
    .page {
        box-sizing: border-box;
        background-color: var(--remote-color);
        color: var(--remote-text-color);
        border: var(--main-border-width) solid var(--main-border-color);
        border-radius: calc(var(--remotewidth) / 7.5);
        padding: calc(var(--remotewidth) / 37.5) calc(var(--remotewidth) / 15.2) calc(var(--remotewidth) / 11);
    }
    .page button:focus {
        outline: 0;
    }
    .page ha-icon {
        width: calc(var(--remotewidth) / 10.8);
        height: calc(var(--remotewidth) / 10.8);
    }
    .page .ripple {
        position: relative;
        overflow: hidden;
        transform: translate3d(0, 0, 0);
    }
    .page .ripple:after {
        content: "";
        display: block;
        position: absolute;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        top: 0;
        left: 0;
        pointer-events: none;
        background-image: radial-gradient(circle, #7a7f87 2%, transparent 10.01%);
        background-repeat: no-repeat;
        background-position: 50%;
        transform: scale(10, 10);
        opacity: 0;
        transition: transform .5s, opacity 1s;
    }
    .page .ripple:active:after {
        transform: scale(0, 0);
        opacity: .3;
        transition: 0s;
    }
    .grid-container-power, .grid-container-cursor, .grid-container-keypad,
    .grid-container-volume-channel-control, .grid-container-media-control {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        overflow: hidden;
        width: var(--remotewidth);
    }
    .grid-container-power {
        height: calc(var(--remotewidth) / 3);
    }
    .grid-container-cursor {
        grid-template-rows: 1fr 1fr 1fr;
        height: var(--remotewidth);
        grid-template-areas: "menu up input" "left ok right" "back down exit";
    }
    .grid-container-keypad {
        grid-template-rows: 1fr 1fr 1fr 1fr;
        height: var(--remotewidth);
        width: calc(var(--remotewidth) - 10%);
        margin: auto;
        border-radius: 35px;
        background-color: var(--remote-button-color);
    }
    .grid-container-source {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr 1fr;
        width: calc(var(--remotewidth) / 1.03);
        margin: auto;
        overflow: hidden;
    }
    .grid-container-volume-channel-control {
        grid-template-rows: 1fr 1fr 1fr;
        height: calc(var(--remotewidth) / 1.4);
        margin-top: calc(var(--remotewidth) / 12);
    }
    .grid-container-media-control {
        grid-template-rows: 1fr 1fr;
        height: calc(var(--remotewidth) / 2.85);
        margin-top: calc(var(--remotewidth) / 12);
    }
    .shape {
        grid-column: 1 / 4;
        grid-row: 1 / 4;
        padding: 5px;
    }
    .item_menu { grid-area: menu; }
    .item_up { grid-area: up; }
    .item_input { grid-area: input; }
    .item_left { grid-area: left; }
    .item_ok { grid-area: ok; }
    .item_right { grid-area: right; }
    .item_back { grid-area: back; }
    .item_down { grid-area: down; }
    .item_exit { grid-area: exit; }
    .page .btn {
        width: 70%;
        height: 70%;
        margin: auto;
        border-width: 0;
        border-radius: 50%;
        display: inline-block;
        place-items: center;
        background-color: var(--remote-button-color);
        color: var(--remote-text-color);
        font-size: calc(var(--remotewidth) / 18.75);
        cursor: pointer;
    }
    .page .static {
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 0px;
        height: 100%;
        cursor: default;
    }
    .btn-flat {
        margin: auto;
        border-width: 0;
        border-radius: calc(var(--remotewidth) / 10);
        background-color: var(--remote-button-color);
        color: var(--remote-text-color);
        font-size: calc(var(--remotewidth) / 18.75);
        cursor: pointer;
    }
    .flat-high {
        width: 70%;
        height: 37%;
    }
    .flat-low {
        width: 70%;
        height: 65%;
    }
    .btn-keypad {
        width: 100%;
        height: 100%;
        border-width: 0;
        background-color: transparent;
        color: var(--remote-text-color);
        font-size: calc(var(--remotewidth) / 10);
        cursor: pointer;
    }
    .btn_source {
        display: flex;
        align-items: center;
        justify-content: center;
        width: calc(var(--remotewidth) / 5.9);
        height: calc(var(--remotewidth) / 8.125);
        margin: calc(var(--remotewidth) / 18.57) auto calc(var(--remotewidth) / 20);
        padding: 0;
        border-width: 0;
        border-radius: calc(var(--remotewidth) / 10);
        background-color: var(--remote-button-color);
        color: var(--remote-text-color);
        cursor: pointer;
    }
    .btn_source svg {
        width: 70%;
        height: 70%;
    }
    .btn_source ha-icon {
        display: flex;
        width: auto;
        height: auto;
        --mdc-icon-size: calc(var(--remotewidth) / 13);
    }
    .ok_button {
        display: flex;
        justify-content: center;
        align-items: center;
        border-radius: 100%;
        background-color: transparent;
        color: var(--remote-text-color);
        font-size: calc(var(--remotewidth) / 16.6);
        cursor: pointer;
    }
`;
