/** The three switches. "both" is its own switch (left + right together). */
type AuxBoxButtonId = "left" | "right" | "both";
/** Footswitch mode, matching AuxBoxFootswitch.Mode in the Swift SDK. */
declare enum FootswitchMode {
    Keyboard = 0,// "hid"
    Midi = 1,// "midi"
    SysEx = 2
}
/** Firmware mode id (the string the protocol uses). */
type FootswitchModeId = "hid" | "midi" | "sysex";
declare function footswitchModeFromId(id: string): FootswitchMode;
declare function footswitchModeId(mode: FootswitchMode): FootswitchModeId;
/** Human label OnSong's apps show (the firmware id "sysex" is shown as "App Direct"). */
declare function footswitchModeLabel(mode: FootswitchMode): string;
/** The `hello` reply shape. */
interface AuxBoxHello {
    ok: boolean;
    proto: number;
    fw: string;
    model: string;
    serial: string;
    revision?: string;
    slot?: string;
    caps: string[];
}
/** A parsed switch EVENT (`{"event":"switch","id":"left","down":true}`). */
interface AuxBoxSwitchEvent {
    button: AuxBoxButtonId;
    down: boolean;
}
/**
 * How the input jack's two conductors (tip, ring) reach the host (firmware 2.0+):
 * one of the four monos (including balanced, the (tip - ring) differential), true
 * stereo, or split (per-channel gain).
 */
type InputModeId = "mono-tip" | "mono-ring" | "mono-sum" | "balanced" | "stereo" | "split";
/**
 * A saved scenario (firmware 2.0+): a named snapshot of the AuxBox's settings (input mode and
 * gains, output level, footswitch and the both-switch wait), kept on the AuxBox itself.
 */
interface AuxBoxScenario {
    /** Its slot, "0" through "7". Stable: saving or deleting others never changes it. */
    id: string;
    /** Its name, ready to show (up to 24 bytes of UTF-8). */
    name: string;
}
/** The saved scenarios and which one the current settings came from (`list scenario`). */
interface AuxBoxScenarioList {
    /** In slot order. */
    scenarios: AuxBoxScenario[];
    /** The loaded scenario's id, or null when none is (none chosen yet, deleted, or after a reset). */
    current: string | null;
    /**
     * The settings changed since the loaded scenario was loaded or saved: offer Save and Save As.
     * Always false when none is loaded.
     */
    dirty: boolean;
}
/** One option in a settings list (output/input/input2/input-mode/footswitch). */
interface AuxBoxOption {
    id: string;
    label: string;
    index?: number;
    /** input-mode options only: USB capture channels this mode presents (1 or 2). */
    channels?: number;
    /** input-mode options only: input-volume sliders the host should show (1 or 2). */
    sliders?: number;
    /** input-mode options only: true for the balanced (differential) mono mode, which cancels
     * common-mode noise from a balanced source. An app can badge it or present it as the default "Mono". */
    balanced?: boolean;
    [extra: string]: unknown;
}
/** One assignable keyboard key for a footswitch (Keyboard mode). */
interface FootswitchKeyChoice {
    id: string;
    label: string;
}
/**
 * What each pedal sends, per mode. Pedal order is always [left, right, both].
 * Keyboard mode uses `keys` (ids from `keyChoices`); MIDI mode uses `channel` + `cc`.
 */
interface FootswitchConfig {
    /** The currently active mode. */
    mode: FootswitchMode;
    /** Keyboard mode: the key id each pedal sends, [left, right, both]. */
    keys: string[];
    /** Keyboard mode: the assignable keys to choose from. */
    keyChoices: FootswitchKeyChoice[];
    /** MIDI mode: channel 1–16. */
    channel: number;
    /** MIDI mode: the CC number each pedal sends, [left, right, both]. */
    cc: number[];
}

export { type AuxBoxButtonId as A, FootswitchMode as F, type InputModeId as I, type AuxBoxSwitchEvent as a, type AuxBoxOption as b, type AuxBoxHello as c, type AuxBoxScenario as d, type AuxBoxScenarioList as e, type FootswitchConfig as f, type FootswitchKeyChoice as g, type FootswitchModeId as h, footswitchModeFromId as i, footswitchModeId as j, footswitchModeLabel as k };
