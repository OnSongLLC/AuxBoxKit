import { A as AuxBoxManager, a as AuxBoxDevice, W as WebMidiCapability } from './manager-n7DOg33Y.js';
import { a as AuxBoxSwitchEvent, b as AuxBoxOption, F as FootswitchMode, A as AuxBoxButtonId } from './types-DB6jHBly.js';

interface UseAuxBox {
    manager: AuxBoxManager;
    devices: AuxBoxDevice[];
    /** The first connected unit, or undefined. */
    device: AuxBoxDevice | undefined;
    /** Three-state Web MIDI check for rendering the right prompt. */
    capability: WebMidiCapability;
    started: boolean;
    connecting: boolean;
    error: Error | null;
    /** Call from a user gesture — requestMIDIAccess triggers the permission prompt. */
    start: () => Promise<void>;
    rescan: () => void;
}
/**
 * Track the manager's devices and connection lifecycle. Mirrors driving
 * AuxBoxManager.shared from Swift. `device` is the first connected unit.
 */
declare function useAuxBox(manager?: AuxBoxManager, options?: {
    autoStart?: boolean;
}): UseAuxBox;
interface TimedSwitchEvent extends AuxBoxSwitchEvent {
    at: number;
}
interface UseFootswitch {
    /** Current footswitch mode (read on connect), or undefined until known. */
    mode: FootswitchMode | undefined;
    /** Change the mode; the unit restarts on a real change and reconnects shortly after. */
    setMode: (mode: FootswitchMode) => Promise<void>;
    /** True briefly after a mode change that restarts the unit. */
    restarting: boolean;
    /** Which switches are held down right now. */
    pressed: Record<AuxBoxButtonId, boolean>;
    /** The most recent switch event. */
    lastEvent: AuxBoxSwitchEvent | null;
    /** Recent switch events, newest first (bounded). */
    events: TimedSwitchEvent[];
    error: Error | null;
}
/**
 * Follow a device's footswitch mode and live switch events. While mounted it turns
 * EVENT reporting on and renews it (the firmware stops events after a timeout), so
 * presses keep arriving, and turns it off on unmount.
 */
declare function useFootswitch(device: AuxBoxDevice | undefined, historyLimit?: number): UseFootswitch;
interface ProtocolEntry {
    dir: "in" | "out";
    bytes: Uint8Array;
    at: number;
}
/** Collect raw SysEx bytes in and out of a device, newest first (bounded). */
declare function useProtocolLog(device: AuxBoxDevice | undefined, limit?: number): ProtocolEntry[];
interface UseAuxBoxSettings {
    output?: AuxBoxOption;
    input?: AuxBoxOption;
    /** Available presets, for building selectors. */
    outputChoices: AuxBoxOption[];
    inputChoices: AuxBoxOption[];
    loading: boolean;
    error: Error | null;
    reload: () => void;
    /** Change the output level by preset id, then refresh. */
    changeOutput: (id: string) => Promise<void>;
    /** Change the input gain by preset id, then refresh. */
    changeInput: (id: string) => Promise<void>;
}
/** Read and change a device's output level and input gain. */
declare function useAuxBoxSettings(device: AuxBoxDevice | undefined): UseAuxBoxSettings;

export { type ProtocolEntry, type TimedSwitchEvent, type UseAuxBox, type UseAuxBoxSettings, type UseFootswitch, useAuxBox, useAuxBoxSettings, useFootswitch, useProtocolLog };
