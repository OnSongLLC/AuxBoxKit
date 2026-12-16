import { A as AuxBoxButtonId } from './types-DB6jHBly.js';

interface MockAuxBoxOptions {
    /** 12-hex chip id + firmware suffix; defaults to a stable mock serial. */
    serial?: string;
    firmware?: string;
    /** Advertised capabilities. */
    caps?: string[];
    /** Starting footswitch mode id. */
    footswitch?: "hid" | "midi" | "sysex";
    /** Port name reported to Web MIDI (detection never relies on it). */
    name?: string;
}
/** Controls the demo/test can use to drive the simulated unit. */
interface MockAuxBox {
    access: MIDIAccess;
    /** Press and release a switch (emits events only while the app enabled them). */
    press(button: AuxBoxButtonId, holdMs?: number): void;
    /** Hold or release a switch. */
    setDown(button: AuxBoxButtonId, down: boolean): void;
    /** Simulate unplugging / replugging (fires statechange, like hot-plug). */
    disconnect(): void;
    reconnect(): void;
}
declare function createMockAuxBox(options?: MockAuxBoxOptions): MockAuxBox;
/**
 * Create a mock and install it as `navigator.requestMIDIAccess`, so AuxBoxManager picks
 * it up transparently (used by the demos' `?mock` mode). Returns the controls.
 */
declare function installMockAuxBox(options?: MockAuxBoxOptions): MockAuxBox;

export { type MockAuxBox, type MockAuxBoxOptions, createMockAuxBox, installMockAuxBox };
