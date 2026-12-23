import { a as AuxBoxSwitchEvent, F as FootswitchMode, c as AuxBoxHello, b as AuxBoxOption, I as InputModeId, e as AuxBoxScenarioList, d as AuxBoxScenario, f as FootswitchConfig } from './types-CjtkevJQ.js';

type SwitchEventListener = (event: AuxBoxSwitchEvent) => void;

/** Reduce a USB serial (e.g. "8CBFEA0A0D38V200") to the 12-hex chip ID. */
declare function identityFromSerial(serial: string): string;
declare class AuxBoxDevice {
    #private;
    readonly identity: string;
    serial?: string;
    firmwareVersion?: string;
    model?: string;
    revision?: string;
    /** Running OTA slot, e.g. "ota_0". */
    slot?: string;
    capabilities: string[];
    /** Current footswitch mode, from the last hello/footswitch read. */
    footswitchMode?: FootswitchMode;
    isConnected: boolean;
    lastSeen?: Date;
    constructor(identity: string);
    /** True once we can talk to the unit and know its firmware. */
    get canChangeSettings(): boolean;
    /** Whether the firmware advertised a capability (e.g. "key", "update", "events"). */
    supports(capability: string): boolean;
    /** `{"cmd":"hello"}` — reads identity, firmware, and capabilities. */
    hello(): Promise<AuxBoxHello>;
    /** `{"cmd":"get","key":key}` — part of the public settings surface. */
    fetch(key: string): Promise<Record<string, unknown>>;
    /** `{"cmd":"list","key":key}` — the options for a setting. */
    fetchChoices(key: string): Promise<Record<string, unknown>>;
    /** `{"cmd":"set","key":key,...values}`. */
    apply(key: string, values: Record<string, unknown>): Promise<Record<string, unknown>>;
    /** Read the current output level (`get output`). */
    getOutput(): Promise<AuxBoxOption>;
    /** Set the output level by id (preset id, or "custom" with `dbu`). */
    setOutput(id: string, extra?: Record<string, unknown>): Promise<Record<string, unknown>>;
    /** Read the current input gain (`get`/`list` reply carries "input"). */
    getInput(): Promise<AuxBoxOption | undefined>;
    setInput(id: string, extra?: Record<string, unknown>): Promise<Record<string, unknown>>;
    /**
     * Read the ring input's gain (`list input2`), the jack's second conductor. Only
     * meaningful in split mode, and only on firmware that advertises "input2" (2.1+).
     */
    getInput2(): Promise<AuxBoxOption | undefined>;
    /** Set the ring input's gain by id (preset id, or "custom" with `db`). Firmware 2.1+. */
    setInput2(id: string, extra?: Record<string, unknown>): Promise<Record<string, unknown>>;
    /**
     * Every input-mode choice (`list input-mode`): how the jack's tip and ring reach the host.
     * Each option carries `channels` (1 or 2 USB capture channels) and `sliders` (how many
     * input-volume sliders to show), so a host can lay out its mixer. Firmware 2.1+.
     */
    getInputModes(): Promise<AuxBoxOption[]>;
    /** Read the current input mode (`list input-mode`). Firmware 2.1+. */
    getInputMode(): Promise<AuxBoxOption | undefined>;
    /**
     * Set the input mode by id. The USB channel layout changes with the mode, so the unit
     * restarts (reply carries `restart:true`) and reconnects a second or two later, then
     * presents the new channel count — re-read the audio device after it comes back.
     */
    setInputMode(id: InputModeId | string): Promise<Record<string, unknown>>;
    /** Read the current footswitch mode (`list footswitch`). */
    getFootswitchMode(): Promise<FootswitchMode>;
    /**
     * Change the footswitch mode. The USB layout changes with the mode, so on a real
     * change the unit restarts (reply carries `restart:true`) and reconnects a second
     * or two later. Mirrors AuxBoxDevice's footswitch-mode change.
     */
    setFootswitchMode(mode: FootswitchMode): Promise<Record<string, unknown>>;
    /**
     * Restore all settings to factory defaults: output level, input gain, footswitch mode and
     * its per-pedal keys / CC, and the both-switch wait. Clears the unit's saved settings (the
     * hardware revision is kept in its own namespace). Defaults put the footswitch back to
     * App Direct (`sysex`); if it wasn't already there the USB layout changes, so the reply
     * carries `restart:true` and the unit reboots and reconnects a moment later. Mirrors the
     * firmware `reset` command. On firmware with scenarios this also erases every saved scenario,
     * leaving the unit clean to hand on; `resetCurrentSettings()` keeps them.
     */
    factoryReset(): Promise<Record<string, unknown>>;
    /**
     * Restore the default settings like `factoryReset()`, but keep every saved scenario so one can
     * be loaded again afterwards (`{"cmd":"reset","scope":"working"}`). Firmware 2.1+.
     */
    resetCurrentSettings(): Promise<Record<string, unknown>>;
    /** The most scenarios an AuxBox keeps. */
    static readonly MAX_SCENARIOS = 8;
    /** The saved scenarios, which is loaded, and whether the settings changed since (`list scenario`). */
    getScenarios(): Promise<AuxBoxScenarioList>;
    /**
     * Load a saved scenario: its settings replace the current ones. When it uses another input or
     * footswitch mode the unit restarts (`restart: true`) and reconnects a second or two later;
     * re-read the settings after it comes back, as for `setInputMode`.
     */
    loadScenario(id: string): Promise<{
        scenario: AuxBoxScenario;
        restart: boolean;
    }>;
    /**
     * Save the current settings as a new scenario, which becomes the loaded one. An empty name
     * becomes "Scenario N". Rejects with the device error "full" once MAX_SCENARIOS are saved.
     */
    saveScenario(name: string): Promise<AuxBoxScenario>;
    /**
     * Save the current settings over the loaded scenario, keeping its name. Rejects with the device
     * error "bad_state" when none is loaded: use `saveScenario(name)`.
     */
    saveCurrentScenario(): Promise<AuxBoxScenario>;
    /** Rename a saved scenario. An empty name becomes "Scenario N". */
    renameScenario(id: string, name: string): Promise<AuxBoxScenario>;
    /** Delete a saved scenario. The current settings stay; if it was the loaded one, none is. */
    deleteScenario(id: string): Promise<void>;
    /**
     * Read what each pedal sends: the current mode, the Keyboard-mode key per pedal with the
     * assignable choices, and the MIDI-mode channel + CC per pedal. Pedal order is
     * [left, right, both]. Parsed from `list footswitch`.
     */
    getFootswitchConfig(): Promise<FootswitchConfig>;
    /**
     * Set the Keyboard-mode key each pedal sends ([left, right, both] key ids). Passes the
     * current mode id so this applies immediately WITHOUT a restart (a restart only happens
     * when the mode itself changes). Pass `switchToKeyboard` to also switch into Keyboard mode.
     */
    setFootswitchKeys(keys: [string, string, string], options?: {
        switchToKeyboard?: boolean;
    }): Promise<Record<string, unknown>>;
    /**
     * Set the MIDI-mode CC each pedal sends ([left, right, both], 0–127) and optionally the
     * channel (1–16). Applies without a restart unless `switchToMidi` changes the mode.
     */
    setFootswitchCC(cc: [number, number, number], channel?: number, options?: {
        switchToMidi?: boolean;
    }): Promise<Record<string, unknown>>;
    /** Turn switch EVENTs on or off (`{"cmd":"events","on":...}`). Renew while listening. */
    setEvents(on: boolean): Promise<Record<string, unknown>>;
    /** `{"cmd":"bothwait","ms":...}` — how long a lone press waits for "both". */
    applyBothWait(milliseconds: number): Promise<Record<string, unknown>>;
    /**
     * Install a firmware image over the control protocol (needs the "update" capability and
     * firmware 2.0's two app slots). The image is the app binary only (`AuxBox-x.y.bin`), not
     * the bootloader/partition table. It streams in 1 KB chunks into the inactive slot; the
     * unit verifies the MD5 and image before switching, so a failed or aborted update leaves
     * the current firmware running. On success the unit restarts and reconnects a moment later.
     *
     * `onProgress(sent, total)` reports bytes flashed. Pass an `AbortSignal` to cancel; the
     * unit is told to abort and keeps its current firmware.
     */
    update(image: Uint8Array, options?: {
        onProgress?: (sent: number, total: number) => void;
        signal?: AbortSignal;
    }): Promise<void>;
    /** Listen for switch presses while connected. Returns an unsubscribe function. */
    onSwitchEvent(listener: SwitchEventListener): () => void;
}

/** The three outcomes a consumer needs to distinguish. */
type WebMidiAvailability = "supported" | "needs-safari-extension" | "unsupported";
/**
 * The current Safari Web MIDI extension. Verified Dec 2026: the earlier Jazz-Soft
 * Mac App Store extensions were removed (their App Store links 404), so the working
 * path is this free, open-source extension, distributed as a direct download (it is
 * not on the Mac App Store). macOS only — there is no iOS/iPadOS equivalent.
 */
declare const SAFARI_WEB_MIDI_EXTENSION: Readonly<{
    name: "Web MIDI for Safari";
    /** Developer's download page (open in Safari, click Download). */
    url: "https://triglavmodular.hu/mods/safari-webmidi/";
    /** Open-source repo. */
    github: "https://github.com/triglav-modular/Safari-WebMIDI";
    note: "macOS 13.5+ and Safari 18.4+. After installing, open the app once, choose Open Safari Settings, and turn on Web MIDI.";
}>;
interface WebMidiCapability {
    availability: WebMidiAvailability;
    /** Human-readable explanation, safe to show to the user. */
    reason: string;
    /** Present when availability === "needs-safari-extension". */
    safariExtension?: typeof SAFARI_WEB_MIDI_EXTENSION;
}
/**
 * Classify the current browser. If the Safari extension is installed it injects
 * `requestMIDIAccess`, so this returns "supported" there too.
 */
declare function detectWebMidi(): WebMidiCapability;
/** Convenience: true only when Web MIDI can be used right now. */
declare function isWebMidiSupported(): boolean;

interface AuxBoxPress extends AuxBoxSwitchEvent {
    identity: string;
}
type DevicesChangedListener = (devices: AuxBoxDevice[]) => void;
type PressListener = (press: AuxBoxPress) => void;
declare class AuxBoxManager {
    private static _shared;
    /** Shared singleton, mirroring AuxBoxManager.shared. */
    static get shared(): AuxBoxManager;
    private access;
    private readonly devicesByIdentity;
    /** output.id -> identity, for bound units (so we don't re-probe them). */
    private readonly boundOutputs;
    private readonly boundInputs;
    private readonly devicesListeners;
    private readonly pressListeners;
    private scanning;
    private rescanQueued;
    /** All known units, connected or remembered. */
    get devices(): AuxBoxDevice[];
    get connectedDevices(): AuxBoxDevice[];
    get connectedDevice(): AuxBoxDevice | undefined;
    device(identity: string): AuxBoxDevice | undefined;
    /** True when Web MIDI can be used right now in this browser/context. */
    static get isSupported(): boolean;
    /**
     * The three-state capability check — {supported, needs-safari-extension, unsupported} —
     * so the UI can prompt the user (e.g. to install the Safari Web MIDI extension) rather
     * than fail silently.
     */
    static capability(): WebMidiCapability;
    /**
     * The browser's current Web MIDI (SysEx) permission, via the Permissions API:
     * "granted" | "denied" | "prompt", or "unknown" when the query isn't available.
     * Lets the app auto-reconnect silently once access has been granted before.
     */
    static permission(): Promise<PermissionState | "unknown">;
    /**
     * Start only if Web MIDI access is already granted, so there's no permission prompt and
     * no user gesture is needed — for auto-reconnecting on page load after the first grant.
     * Returns true if it started. If permission is still "prompt", call start() from a click.
     */
    startIfPermitted(): Promise<boolean>;
    /**
     * Request Web MIDI access with SysEx (triggers the one-time permission prompt), wire
     * up hot-plug, and do a first scan. Call once; mirrors AuxBoxManager.start().
     */
    start(): Promise<void>;
    /** Re-scan the port list for AuxBox units. Mirrors AuxBoxManager.refresh(). */
    refresh(): Promise<void>;
    onDevicesChanged(listener: DevicesChangedListener): () => void;
    onPress(listener: PressListener): () => void;
    /** Forget a remembered, disconnected unit. */
    forget(device: AuxBoxDevice): void;
    private queueRescan;
    private scan;
    private bind;
    private disconnect;
    private handlePress;
    private notifyDevicesChanged;
}

export { AuxBoxManager as A, type DevicesChangedListener as D, type PressListener as P, SAFARI_WEB_MIDI_EXTENSION as S, type WebMidiCapability as W, AuxBoxDevice as a, type AuxBoxPress as b, type WebMidiAvailability as c, detectWebMidi as d, isWebMidiSupported as e, identityFromSerial as i };
