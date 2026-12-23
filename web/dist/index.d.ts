export { a as AuxBoxDevice, A as AuxBoxManager, b as AuxBoxPress, D as DevicesChangedListener, P as PressListener, S as SAFARI_WEB_MIDI_EXTENSION, c as WebMidiAvailability, W as WebMidiCapability, d as detectWebMidi, i as identityFromSerial, e as isWebMidiSupported } from './manager-D5Us9MDz.js';
export { A as AuxBoxButtonId, c as AuxBoxHello, b as AuxBoxOption, d as AuxBoxScenario, e as AuxBoxScenarioList, a as AuxBoxSwitchEvent, f as FootswitchConfig, g as FootswitchKeyChoice, F as FootswitchMode, h as FootswitchModeId, I as InputModeId, i as footswitchModeFromId, j as footswitchModeId, k as footswitchModeLabel } from './types-CjtkevJQ.js';

type AuxBoxErrorKind = "not-connected" | "timeout" | "unsupported" | "device" | "io";
declare class AuxBoxError extends Error {
    readonly kind: AuxBoxErrorKind;
    /** Firmware `err` code, for kind === "device" (e.g. "bad_value", "unsupported"). */
    readonly code?: string;
    constructor(kind: AuxBoxErrorKind, message: string, code?: string);
    static notConnected(): AuxBoxError;
    static timeout(): AuxBoxError;
    static unsupported(): AuxBoxError;
    /** Built from a `{"ok":false,"err":...,"msg":...}` reply. */
    static device(code: string, message: string): AuxBoxError;
    static io(message: string): AuxBoxError;
}

interface FirmwarePart {
    offset: string;
    url: string;
    sha256?: string;
}
interface FirmwareRelease {
    version: string;
    date?: string;
    notes?: string;
    parts: FirmwarePart[];
}
interface FirmwareCatalog {
    latest: string;
    releases: FirmwareRelease[];
    [extra: string]: unknown;
}
/** The live OnSong firmware catalog. */
declare const DEFAULT_CATALOG_URL = "https://onsongapp.com/auxbox/manager/catalog.json";
/** Fetch and parse a firmware catalog. */
declare function fetchCatalog(url?: string, init?: RequestInit): Promise<FirmwareCatalog>;
/** Find a release by version. */
declare function releaseFor(catalog: FirmwareCatalog, version: string): FirmwareRelease | undefined;
/** The app image part a firmware update installs (the main application partition). */
declare function appImagePart(release: FirmwareRelease): FirmwarePart | undefined;
/**
 * Download a release's app image and (if the catalog lists a sha256) verify it. The URL is
 * resolved relative to `catalogUrl`. Returns the raw bytes to pass to device.update().
 */
declare function fetchFirmwareImage(release: FirmwareRelease, options?: {
    catalogUrl?: string;
    signal?: AbortSignal;
}): Promise<Uint8Array>;

export { AuxBoxError, type AuxBoxErrorKind, DEFAULT_CATALOG_URL, type FirmwareCatalog, type FirmwarePart, type FirmwareRelease, appImagePart, fetchCatalog, fetchFirmwareImage, releaseFor };
