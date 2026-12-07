const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const sourceDirectory = path.resolve(__dirname, "../src");
const compiled = new Map();
const plain = (value) => JSON.parse(JSON.stringify(value));

function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function template(strings, ...values) {
  return { strings, values };
}

function markup(value) {
  if (value == null || typeof value === "function") return "";
  if (Array.isArray(value)) return value.map(markup).join("");
  if (value.strings) {
    return value.strings.reduce((text, part, index) =>
      text + part + markup(value.values[index]), "");
  }
  return String(value);
}

// Mock only browser/Lit boundaries; execute the actual compiled card and editor.
function runtime() {
  const registry = new Map();
  const modules = new Map();
  const timers = new Map();
  let now = 0;
  let nextTimer = 0;
  const schedule = (callback, delay, interval = 0) => {
    const id = ++nextTimer;
    timers.set(id, { callback, at: now + delay, interval });
    return id;
  };
  class Element extends EventTarget {
    requestUpdate() {}
    firstUpdated() {}
  }
  class CustomEventMock extends Event {
    constructor(type, options) {
      super(type, options);
      this.detail = options.detail;
    }
  }
  const customElements = {
    define: (tag, element) => registry.set(tag, element),
    get: (tag) => registry.get(tag),
  };
  const context = vm.createContext({
    console: { info() {}, warn() {} },
    window: {},
    customElements,
    CustomEvent: CustomEventMock,
    setTimeout: (callback, delay) => schedule(callback, delay),
    setInterval: (callback, delay) => schedule(callback, delay, delay),
    clearTimeout: (id) => timers.delete(id),
    clearInterval: (id) => timers.delete(id),
  });
  function load(filename) {
    const absolute = path.resolve(sourceDirectory, filename);
    if (modules.has(absolute)) return modules.get(absolute).exports;
    if (!compiled.has(absolute)) {
      compiled.set(absolute, ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
        compilerOptions: {
          target: ts.ScriptTarget.ES2020,
          module: ts.ModuleKind.CommonJS,
          experimentalDecorators: true,
        },
      }).outputText);
    }
    const module = { exports: {} };
    modules.set(absolute, module);
    const requireMock = (name) => {
      if (name === "lit") return { LitElement: Element, html: template, css: template };
      if (name === "lit/decorators.js") {
        return { customElement: (tag) => (element) => {
          customElements.define(tag, element);
          return element;
        } };
      }
      if (name.startsWith(".")) {
        return load(path.relative(sourceDirectory, path.resolve(path.dirname(absolute), name + ".ts")));
      }
      throw new Error("Unexpected runtime dependency: " + name);
    };
    vm.runInContext("(function(require, module, exports) {\n" +
      compiled.get(absolute) + "\n})", context, { filename: absolute })(
      requireMock, module, module.exports);
    return module.exports;
  }
  load("samsung-remote-control.ts");
  return {
    Card: registry.get("samsung-remote-control"),
    Editor: registry.get("samsung-remote-control-editor"),
    names: load("entity-name.ts"),
    customElements,
    advance(milliseconds) {
      const end = now + milliseconds;
      while (true) {
        const pending = [...timers.entries()].filter(([, timer]) => timer.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!pending) break;
        const [id, timer] = pending;
        now = timer.at;
        if (timer.interval) timer.at += timer.interval;
        else timers.delete(id);
        timer.callback();
      }
      now = end;
    },
  };
}

function fixture(config = {}) {
  const app = runtime();
  const calls = [];
  const tv = {
    entity_id: "media_player.tv",
    state: "on",
    attributes: {
      friendly_name: "Living room TV",
      volume_level: 0.4,
      is_volume_muted: false,
      source: "HDMI 1",
      source_list: ["HDMI 1", "Netflix"],
    },
  };
  const hass = {
    config: { version: "2026.10.4" },
    states: {
      "media_player.tv": tv,
      "media_player.receiver": {
        entity_id: "media_player.receiver",
        attributes: { volume_level: 0.5, friendly_name: "Receiver" },
      },
    },
    entities: {
      "media_player.tv": { platform: "samsungtv_smart" },
      "media_player.receiver": { platform: "denonavr" },
    },
    services: { media_player: { volume_up: {}, volume_down: {} } },
    callService: (...arguments_) => calls.push(arguments_),
  };
  const card = new app.Card();
  card.hass = hass;
  card.setConfig({ entity: "media_player.tv", ...config });
  return { ...app, card, hass, tv, calls };
}

function button(html, id) {
  const match = html.match(new RegExp('<button[^>]*id="' + id + '"[^>]*>[\\s\\S]*?</button>'));
  assert.ok(match, "Button " + id + " must be rendered");
  return match[0];
}

test("entity names use the new formatter, preserve strings and tolerate missing state", () => {
  const { names, hass } = fixture();
  const composed = [{ type: "area" }, { type: "text", text: "-" }, { type: "device" }];
  let arguments_;
  hass.formatEntityName = (...args) => { arguments_ = args; return "Living room - LG"; };
  assert.equal(names.computeEntityName(hass, "media_player.tv", composed), "Living room - LG");
  assert.equal(arguments_[0], hass.states["media_player.tv"]);
  assert.equal(arguments_[1], composed);
  hass.formatEntityName = () => { throw new Error("Must not format a plain override"); };
  assert.equal(names.computeEntityName(hass, "media_player.tv", "My TV"), "My TV");
  assert.equal(names.computeEntityName(hass, "media_player.missing"), "");
  assert.equal(names.computeEntityName(undefined, "media_player.tv"), "");
  assert.equal(names.computeEntityName({}, "media_player.tv"), "");
});

test("old HA versions and missing helpers fall back to friendly names", () => {
  const { names, hass } = fixture();
  hass.config.version = "2026.3.0";
  hass.formatEntityName = () => { throw new Error("Old signature must not be called"); };
  assert.equal(names.computeEntityName(hass, "media_player.tv", [{ type: "area" }]), "Living room TV");
  hass.config.version = "2026.4.0";
  delete hass.formatEntityName;
  assert.equal(names.computeEntityName(hass, "media_player.tv"), "Living room TV");
  hass.formatEntityName = (_state, name) => name === undefined ? "Default name" : "Unexpected";
  assert.equal(names.computeEntityName(hass, "media_player.tv", ""), "Default name");
});

test("name editor chooses the available control and saves or removes names immutably", () => {
  const { Editor, customElements, hass } = fixture();
  const editor = new Editor();
  editor.hass = hass;
  editor.setConfig(freeze({ entity: "media_player.tv", name: "Old name" }));
  assert.match(markup(editor.setRemoteName("Old name")), /<input/);
  hass.formatEntityName = () => "Living room";
  customElements.define("ha-selector", class {});
  assert.match(markup(editor.setRemoteName("Old name")), /<ha-selector/);
  const original = editor._config;
  let saved;
  editor.addEventListener("config-changed", (event) => saved = event.detail.config);
  const composed = [{ type: "area" }];
  editor.remoteNameChanged({ stopPropagation() {}, detail: { value: composed } });
  assert.equal(saved.name, composed);
  assert.equal(original.name, "Old name");
  editor.remoteNameChanged({ stopPropagation() {}, detail: { value: undefined } });
  assert.equal("name" in saved, false);
  hass.config.version = "2026.3.0";
  assert.match(markup(editor.setRemoteName(composed)), /<input/);
});

test("card titles default to the TV name, can be hidden, and support structured names", () => {
  const { card, hass } = fixture();
  assert.match(markup(card.render()), />Living room TV<\/div>/);
  card.setConfig({ ...card.config, show_name: false });
  assert.doesNotMatch(markup(card.render()), /class="tv_title"/);
  card.setConfig({ ...card.config, show_name: true });
  hass.formatEntityName = () => "Living room";
  card.setConfig({ ...card.config, name: "My TV" });
  assert.match(markup(card.render()), />My TV<\/div>/);
  card.setConfig({ ...card.config, name: [{ type: "area" }] });
  assert.match(markup(card.render()), />Living room<\/div>/);
});

test("all entity dropdown labels use the formatter", () => {
  const { Editor, hass } = fixture();
  hass.formatEntityName = (state) => "Formatted " + state.entity_id;
  const editor = new Editor();
  editor.hass = hass;
  editor.setConfig({ entity: "media_player.tv" });
  const dropdown = markup(editor.getTvEntityDropdown("media_player.tv"));
  assert.match(dropdown, /Formatted media_player\.tv/);
  assert.doesNotMatch(dropdown, /media_player\.receiver/, "Only samsungtv_smart players are listed");
});

test("WoL keeps its default payload and forwards only configured options", () => {
  const { card, calls } = fixture({ mac: "00:11:22:33:44:55" });
  card._media_player_turn_on(card.config.mac);
  assert.deepEqual(plain(calls.pop()), ["wake_on_lan", "send_magic_packet", {
    mac: "00:11:22:33:44:55",
  }]);
  card.config = { ...card.config, broadcast_address: "192.168.20.255", broadcast_port: 7 };
  card._media_player_turn_on(card.config.mac);
  assert.deepEqual(plain(calls.pop()[2]), {
    mac: "00:11:22:33:44:55", broadcast_address: "192.168.20.255", broadcast_port: 7,
  });
  card.config = { ...card.config, broadcast_address: "", broadcast_port: "" };
  card._media_player_turn_on(card.config.mac);
  assert.deepEqual(plain(calls.pop()[2]), { mac: "00:11:22:33:44:55" });
  delete card.config.mac;
  card._media_player_turn_on(undefined);
  assert.deepEqual(plain(calls.pop()), ["media_player", "turn_on", { entity_id: "media_player.tv" }]);
});

const sendKey = (code) => ["media_player", "play_media", {
  entity_id: "media_player.tv", media_content_type: "send_key", media_content_id: code,
}];

test("absent, empty, icon-only and style-only overrides preserve the original key", () => {
  for (const override of [undefined, null, {}, { icon: "mdi:lamp" }, { style: "color: green;" },
    { service: "" }, { service: "  " }, { code: "" }]) {
    const { card, calls } = fixture({ keys: { PLAY: override } });
    card._press("PLAY");
    assert.deepEqual(plain(calls[0]), sendKey("KEY_PLAY"));
  }
});

test("a code override changes only the key sent", () => {
  const { card, calls } = fixture({ keys: { BLUE: { code: "KEY_CYAN" } } });
  card._press("BLUE");
  card._press("RED");
  assert.deepEqual(plain(calls), [sendKey("KEY_CYAN"), sendKey("KEY_RED")]);
});

test("app buttons launch their app id, which an app override replaces", () => {
  const { card, calls } = fixture({ keys: { PLEX: { app: "Plex" } } });
  card._press("NETFLIX");
  card._press("PLEX");
  assert.deepEqual(plain(calls), [
    ["media_player", "play_media", { entity_id: "media_player.tv", media_content_type: "app", media_content_id: "11101200001" }],
    ["media_player", "play_media", { entity_id: "media_player.tv", media_content_type: "app", media_content_id: "Plex" }],
  ]);
});

test("custom services receive only their configured data, including script calls without data", () => {
  const { card, calls } = fixture({ keys: {
    PLAY: { service: "media_player.volume_up", data: { entity_id: "media_player.receiver" } },
    STOP: { service: "script.stop_everything" },
  } });
  card._press("PLAY");
  assert.deepEqual(plain(calls[0]), ["media_player", "volume_up", { entity_id: "media_player.receiver" }]);
  card._press("STOP");
  assert.equal(calls[1][0], "script");
  assert.equal(calls[1][1], "stop_everything");
  assert.equal(calls[1][2], undefined);
});

test("every remote button is rendered once, in the physical layout order", () => {
  const { card, calls } = fixture();
  const html = markup(card.render());
  const titles = [...html.matchAll(/<button[^>]*title="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(titles, ["Power", "Source", "1", "2", "3", "4", "5", "6", "7", "8", "9", "-", "0",
    "Previous channel", "Volume up", "Volume down", "Mute", "Channel list", "Channel up", "Channel down",
    "Netflix", "Prime Video", "Disney+", "Plex",
    "Media.P", "Menu", "Guide", "Tools", "Up", "Info", "Left", "Enter/OK", "Right", "Return", "Down", "Exit",
    "A (red)", "B (green)", "C (yellow)", "D (blue)", "E-Manual", "PIP", "Football mode", "Stop",
    "Rewind", "Play", "Pause", "Fast forward"]);
  assert.equal(calls.length, 0);
});

test("button icon and style overrides apply to labelled, icon and volume buttons", () => {
  const { card } = fixture({ keys: {
    MENU: { icon: "mdi:test-menu", style: "background: gold;" },
    PLAY: { icon: "mdi:test-play", style: "background: gold;" },
    VOLUME_UP: { icon: "mdi:test-volume", style: "background: gold;" },
    RED: { style: "border: 1px solid;" },
  } });
  const html = markup(card.render());
  for (const icon of ["mdi:test-menu", "mdi:test-play", "mdi:test-volume"]) {
    const rendered = html.match(/<button\b[\s\S]*?<\/button>/g).find((b) => b.includes(icon));
    assert.ok(rendered, icon);
    assert.match(rendered, /style="[^"]*background: gold;/);
  }
  assert.match(button(html, "plusButton"), /mdi:test-volume/);
  assert.equal(card._getButtonStyle("RED", "color: white;"), "color: white; border: 1px solid;");
});

test("power uses the media_player turn_off and turn_on services", () => {
  const { card, calls } = fixture();
  card._media_player_service("POWER", "turn_off");
  assert.deepEqual(plain(calls.pop()), ["media_player", "turn_off", { entity_id: "media_player.tv" }]);
  card._media_player_turn_on(undefined);
  assert.deepEqual(plain(calls.pop()), ["media_player", "turn_on", { entity_id: "media_player.tv" }]);
});

test("a missing entity renders a warning instead of throwing", () => {
  const { card } = fixture({ entity: "media_player.gone" });
  assert.match(markup(card.render()), /Entity not available: media_player\.gone/);
});

test("editor override additions, edits and deletions never mutate received config or nested data", () => {
  const { Editor } = fixture();
  const editor = new Editor();
  const original = freeze({ entity: "media_player.tv", keys: {
    PLAY: { service: "media_player.volume_mute", data: {
      entity_id: "media_player.receiver", is_volume_muted: true,
    } },
  } });
  editor.setConfig(original);
  let saved;
  editor.addEventListener("config-changed", (event) => saved = event.detail.config);
  editor._updateOverrideField("PLAY", "entity_id", "");
  assert.deepEqual(plain(saved.keys.PLAY.data), { is_volume_muted: true });
  assert.equal(original.keys.PLAY.data.entity_id, "media_player.receiver");
  editor._updateOverrideField("PLAY", "icon", "mdi:volume-high");
  assert.equal(original.keys.PLAY.icon, undefined);
  assert.equal(saved.keys.PLAY.icon, "mdi:volume-high");
  editor._updateOverrideField("PLAY", "code", "KEY_PLAY_BACK");
  assert.equal(saved.keys.PLAY.code, "KEY_PLAY_BACK");
  assert.equal(original.keys.PLAY.code, undefined);
  editor._onButtonSelect({ target: { value: "VOLUME_UP" } });
  assert.deepEqual(plain(saved.keys.VOLUME_UP), {});
  editor._deleteOverride("VOLUME_UP");
  editor._deleteOverride("PLAY");
  assert.equal("keys" in saved, false);
  const reopened = new Editor();
  reopened.setConfig(plain(saved));
  assert.equal("keys" in reopened._config, false);
});

test("volume clicks and holds keep using the configured services on mouse and touch", () => {
  for (const key of ["VOLUME_UP", "VOLUME_DOWN"]) {
    for (const input of ["mousedown", "touchstart"]) {
      const service = key.toLowerCase();
      const { card, calls, advance } = fixture({ keys: {
        [key]: { service: "media_player." + service, data: { entity_id: "media_player.receiver" } },
      } });
      const press = () => card._holdStart(service, new Event(input, { cancelable: true }));
      press();
      card._holdEnd(service);
      assert.equal(calls.length, 1);
      assert.deepEqual(plain(calls[0]), ["media_player", service, { entity_id: "media_player.receiver" }]);
      advance(600);
      calls.length = 0;
      press();
      advance(850);
      assert.ok(calls.length >= 3, key + " must repeat while held");
      card._holdEnd(service);
      const count = calls.length;
      advance(1000);
      assert.equal(calls.length, count, "Release must stop repeats");
      calls.forEach((call) => assert.deepEqual(plain(call), [
        "media_player", service, { entity_id: "media_player.receiver" },
      ]));
    }
  }
});

test("the simplified layout follows the LG card and keeps overrides", () => {
  const { card, calls } = fixture({ layout: "simplified", keys: { UP: { icon: "mdi:test-up" } } });
  const titles = (html) => [...html.matchAll(/<button[^>]*title="([^"]+)"/g)].map((m) => m[1]);
  let html = markup(card.render());
  assert.match(html, /class="page"/);
  assert.doesNotMatch(html, /class="remote"/);
  assert.deepEqual(titles(html), ["Channel list", "Power", "Keypad", "Menu", "Up", "Source", "Left",
    "Enter/OK", "Right", "Return", "Down", "Exit", "Netflix", "Prime Video", "Disney+", "Plex",
    "Volume up", "Home", "Channel up", "Mute", "Volume down", "Info", "Channel down",
    "Play", "Pause", "Stop", "Rewind", "Record", "Fast forward"]);
  assert.match(html, /mdi:test-up/);
  assert.match(html, />OK<\/button>/);
  assert.match(html, /title="Power"\s+style="color: red;"/);
  card._show_keypad = true;
  html = markup(card.render());
  assert.deepEqual(titles(html).slice(3, 13), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]);
  card._press("HOME");
  assert.equal(plain(calls[0])[2].media_content_id, "KEY_HOME");
});
