export const CARD_VERSION = "v@CARD_VERSION_PLACEHOLDER@";
export const CARD_TAG_NAME = "samsung-remote-control";
export const EDITOR_CARD_TAG_NAME = "samsung-remote-control-editor";
export const PLATFORM = "samsungtv_smart";

export interface ButtonDefinition {
  name: string;          // shown in the editor's override list and as tooltip
  code?: string;         // samsungtv_smart key sent through media_player.play_media (send_key)
  app?: string;          // Tizen app id launched through media_player.play_media (app)
  label?: string;        // text on the button when it has no icon
  icon?: string;         // mdi icon, or "amazon" / "disney" for the bundled SVG logos
  style?: string;
}

// Every button of the remote, keyed by the id used in `keys` overrides.
// POWER, VOLUME_UP and VOLUME_DOWN have no code: they call media_player services.
// App buttons launch an app instead of sending a key.
// ponytail: codes marked "unverified" are not in the integration's key list; users
// fix them per button with `keys.<ID>.code` (or `.app`) until confirmed on a real TV.
export const BUTTONS: Record<string, ButtonDefinition> = {
  POWER: { name: "Power", icon: "mdi:power" },
  SOURCE: { name: "Source", code: "KEY_SOURCE", label: "SOURCE" },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) =>
    [String(n), { name: String(n), code: `KEY_${n}`, label: String(n) }])),
  DASH: { name: "-", code: "KEY_PLUS100", label: "-" }, // unverified
  PRECH: { name: "Previous channel", code: "KEY_PRECH", label: "PRE-CH" },
  VOLUME_UP: { name: "Volume up", icon: "mdi:plus" },
  VOLUME_DOWN: { name: "Volume down", icon: "mdi:minus" },
  MUTE: { name: "Mute", code: "KEY_MUTE", icon: "mdi:volume-off" },
  CH_LIST: { name: "Channel list", code: "KEY_CH_LIST", label: "CH LIST" },
  CHUP: { name: "Channel up", code: "KEY_CHUP", icon: "mdi:chevron-up" },
  CHDOWN: { name: "Channel down", code: "KEY_CHDOWN", icon: "mdi:chevron-down" },
  // Netflix, Prime Video and Disney+ ids come from the user's samsungtv_smart app_list.
  // play_media (app) accepts a raw id, so no app_list entry is needed.
  NETFLIX: { name: "Netflix", app: "11101200001", icon: "mdi:netflix" },
  PRIME_VIDEO: { name: "Prime Video", app: "3201512006785", icon: "amazon" },
  DISNEY: { name: "Disney+", app: "3201901017640", icon: "disney" },
  PLEX: { name: "Plex", app: "3201512006963", icon: "mdi:plex" }, // unverified
  MEDIA_P: { name: "Media.P", code: "KEY_W_LINK", label: "MEDIA.P" }, // unverified
  MENU: { name: "Menu", code: "KEY_MENU", label: "MENU" },
  GUIDE: { name: "Guide", code: "KEY_GUIDE", label: "GUIDE" },
  TOOLS: { name: "Tools", code: "KEY_TOOLS", label: "TOOLS" },
  INFO: { name: "Info", code: "KEY_INFO", label: "INFO" },
  UP: { name: "Up", code: "KEY_UP", icon: "mdi:menu-up" },
  DOWN: { name: "Down", code: "KEY_DOWN", icon: "mdi:menu-down" },
  LEFT: { name: "Left", code: "KEY_LEFT", icon: "mdi:menu-left" },
  RIGHT: { name: "Right", code: "KEY_RIGHT", icon: "mdi:menu-right" },
  ENTER: { name: "Enter/OK", code: "KEY_ENTER", icon: "mdi:keyboard-return" },
  RETURN: { name: "Return", code: "KEY_RETURN", label: "RETURN" },
  EXIT: { name: "Exit", code: "KEY_EXIT", label: "EXIT" },
  RED: { name: "A (red)", code: "KEY_RED", label: "A", style: "background-color: #d32f2f; color: white;" },
  GREEN: { name: "B (green)", code: "KEY_GREEN", label: "B", style: "background-color: #009e73; color: white;" },
  YELLOW: { name: "C (yellow)", code: "KEY_YELLOW", label: "C", style: "background-color: #f0a830; color: white;" },
  // The integration's own shortcuts send KEY_BLUE; its key list names KEY_CYAN.
  BLUE: { name: "D (blue)", code: "KEY_BLUE", label: "D", style: "background-color: #3f6fd8; color: white;" },
  E_MANUAL: { name: "E-Manual", code: "KEY_EMANUAL", label: "E-MANUAL" }, // unverified
  PIP: { name: "PIP", code: "KEY_PIP_ONOFF", label: "PIP" },
  SPORTS: { name: "Football mode", code: "KEY_SPORTS", icon: "mdi:soccer" }, // unverified
  STOP: { name: "Stop", code: "KEY_STOP", icon: "mdi:stop" },
  // Only in the simplified layout.
  HOME: { name: "Home", code: "KEY_HOME", icon: "mdi:home" },
  REC: { name: "Record", code: "KEY_REC", icon: "mdi:record", style: "color: red;" },
  REWIND: { name: "Rewind", code: "KEY_REWIND", icon: "mdi:rewind" },
  PLAY: { name: "Play", code: "KEY_PLAY", icon: "mdi:play" },
  PAUSE: { name: "Pause", code: "KEY_PAUSE", icon: "mdi:pause" },
  FF: { name: "Fast forward", code: "KEY_FF", icon: "mdi:fast-forward" },
};
