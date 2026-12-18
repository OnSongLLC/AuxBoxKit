# @onsongllc/auxbox-web

Web MIDI SDK for the OnSong® AuxBox (ESP32-S3 USB audio interface with two footswitches).
Find a connected AuxBox, read and change its settings, receive footswitch presses, and update
its firmware — all from the browser. Mirrors the native [AuxBoxKit](https://github.com/OnSongLLC/AuxBoxKit)
API for Apple and Android.

## Requirements

- **Web MIDI API with SysEx.** Chrome, Edge, and Android Chrome support it. Safari needs a Web
  MIDI browser extension.
- A **secure context** (HTTPS, or `localhost` for development).
- The first connection triggers the browser's one-time MIDI/SysEx permission prompt.

## Install

```sh
npm install @onsongllc/auxbox-web
```

## Quick start

```ts
import { AuxBoxManager, detectWebMidi } from "@onsongllc/auxbox-web";

// 1. Check the browser can do Web MIDI (otherwise show cap.message).
const cap = detectWebMidi();
if (cap.availability !== "supported") {
  console.warn(cap.message);
}

// 2. Start the manager (prompts for SysEx permission on first use) and find the AuxBox.
const manager = new AuxBoxManager();
await manager.start();

const box = manager.connectedDevice;
if (box) {
  console.log(box.model, box.firmwareVersion, box.serial);

  // Read and change settings.
  const output = await box.getOutput();
  await box.setOutput("hot");
}

// 3. React to hot-plug (unplug / replug).
manager.onDevicesChanged(() => {
  console.log("connected:", manager.connectedDevice?.serial);
});
```

Once the user has granted MIDI permission, you can reconnect silently on a later visit without a
gesture:

```ts
if (await manager.startIfPermitted()) {
  // already permitted — connected without a prompt
}
```

## Footswitch presses

```ts
// Across all devices:
manager.onPress((press) => {
  console.log(press.switch, press.down); // "left" | "right" | "both"
});

// Or per device — remember to enable event reporting:
const stop = box.onSwitchEvent((e) => console.log(e));
await box.setEvents(true);
// …later: stop();
```

## Footswitch mode and mapping

```ts
import { FootswitchMode } from "@onsongllc/auxbox-web";

await box.setFootswitchMode(FootswitchMode.Keyboard); // Keyboard | Midi | SysEx (App Direct)

const config = await box.getFootswitchConfig(); // mode + per-pedal keys / CC, order [left, right, both]
await box.setFootswitchKeys(["up", "down", "eject"]); // Keyboard mode
await box.setFootswitchCC([80, 82, 81], 1);           // MIDI mode (cc[], channel)
```

Changing the mode changes the USB layout, so the unit restarts and reconnects a moment later;
key/CC changes apply immediately.

## Input channels (firmware 2.0+)

The input jack's two conductors (tip and ring) can reach the host in several ways. Build a picker
from the choices — each carries `channels` (USB capture channels) and `sliders` (how many input
gains to show) — never hard-code the modes:

```ts
const modes = await box.getInputModes(); // mono-tip | mono-ring | mono-sum | stereo | split
const current = await box.getInputMode();
await box.setInputMode("split"); // restarts: the channel layout changes — re-read the audio device

// In split mode the ring gets its own gain, alongside getInput()/setInput() for the tip:
await box.setInput2("line");
```

Like the footswitch mode, `setInputMode` restarts the unit (the reply carries `restart:true`) when
the mode actually changes; the gain calls apply immediately.

## Firmware update

```ts
import { fetchCatalog, fetchFirmwareImage } from "@onsongllc/auxbox-web";

if (box.supports("update")) {
  // From the OnSong catalog…
  const catalog = await fetchCatalog();
  const image = await fetchFirmwareImage(catalog.releases[0]);
  // …or from a local file: new Uint8Array(await file.arrayBuffer())

  await box.update(image, {
    onProgress: (sent, total) => console.log(`${Math.round((sent / total) * 100)}%`),
  });
  // The unit verifies the image, switches to it, reboots, and reconnects.
}
```

The image is written to the inactive firmware slot and only activated after it verifies, so an
interrupted update leaves the current firmware running.

## Factory reset

```ts
await box.factoryReset(); // restores output, input, footswitch mode + mapping to defaults
```

## React

```tsx
import { useAuxBox, useFootswitch, useAuxBoxSettings } from "@onsongllc/auxbox-web/react";

function Panel({ manager }) {
  const { device } = useAuxBox(manager);          // connect + hot-plug
  const { mode, setMode, pressed } = useFootswitch(device);
  const settings = useAuxBoxSettings(device);     // output/input + choices
  // …
}
```

## Testing without hardware

A mock AuxBox implements the same wire behaviour, so demos and tests run with no device:

```ts
import { installMockAuxBox } from "@onsongllc/auxbox-web/mock";

installMockAuxBox();            // makes navigator.requestMIDIAccess return a fake AuxBox
const manager = new AuxBoxManager();
await manager.start();
```

## License

Proprietary. Copyright © 2026 OnSong LLC. All rights reserved. See [LICENSE.md](./LICENSE.md).
