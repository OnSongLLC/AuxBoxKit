# AuxBoxKit Developer Guide

This guide is for app developers who want to work with the OnSong® AuxBox. It covers:

- what the AuxBox is and what it can do;
- how AuxBoxKit finds an AuxBox and reports its footswitch presses;
- how to read and change its settings with `send` and its helpers.

AuxBoxKit is distributed as binaries: an XCFramework through Swift Package Manager, and an AAR through Maven.

---

## 1. What the AuxBox is

The AuxBox is a stage box for musicians using a phone, tablet or computer. One USB-C cable to the device carries
audio, video, MIDI and power, and the AuxBox adds:

| Part | What it does |
|---|---|
| **USB-C host port** | The one cable to the device (USB 3): audio, MIDI, video and charging together. |
| **Charging** | USB-C port with fast-charging up to 60 watts. Without a charger plugged in, the AuxBox runs from the device. |
| **HDMI output** | 4K at 60 Hz: the device's external display, for lyrics, charts or a confidence monitor. |
| **Stereo XLR outputs** | Two channels, left and right: balanced, +4 dBu, with ground lift. Calibrated level presets set how hot they run. |
| **Instrument input** | One 1/4" jack for an instrument, line source or microphone, with adjustable gain. |
| **USB-A port** | USB 2.0 expansion: a MIDI keyboard, the included 5-pin DIN MIDI connector, a USB-to-Ethernet adapter and more. |
| **Two footswitches** | Left and right. Pressing both together is a third switch, **Both**. |

### What AuxBoxKit covers

**AuxBoxKit handles the footswitches and the AuxBox's settings.** Everything else works through the operating
system's own support for USB, with no SDK needed:

| Feature | How your app sees it |
|---|---|
| Audio | A standard USB audio device. Output is two channels (left and right XLR). The instrument input is one or two channels, depending on `inputMode` (firmware 2.1+; one channel before). |
| HDMI | An external display: a connected `UIScreen` / external display scene on iOS, a `Display` on Android. |
| USB-A devices | Each one appears as its own device. A MIDI keyboard shows up in CoreMIDI or `android.media.midi` under its own name, not as the AuxBox. |
| Charging | Nothing to do. |

The AuxBox keeps its settings when unplugged.

### The footswitches: three modes

What the switches send depends on the AuxBox's **footswitch mode**:

| Mode | id | The AuxBox sends | Good for |
|---|---|---|---|
| **SysEx** (default since firmware 2.0) | `sysex` | A press event, only to apps that talk to the AuxBox | Apps using AuxBoxKit. Nothing else reacts, and touch-based devices keep their on-screen keyboard. |
| **MIDI** | `midi` | A Control Change per switch (default channel 1, CC 80 / 82 / 81) | DAWs and apps with MIDI Learn |
| **Keyboard** | `hid` | A key per switch (default Arrow Up / Arrow Down / Eject) | Apps that only understand page-turner keys |

**AuxBoxKit hides this from you.** Whatever the mode, every press reaches your app as an `AuxBoxPress`
with `left`, `right` or `both`. If a user changes the mode, your app keeps working.

### Firmware versions

| Firmware | What it adds for apps |
|---|---|
| 1.5–1.7 | Settings on a Mac, and on Android with USB permission. |
| **2.0** | Settings on every platform, including iPhone and iPad; SysEx mode; switch events; the both-switch wait; firmware updates from the app; the stored hardware revision. |
| **2.1** | Input modes, with a second input channel and gain; scenarios; a reset that keeps them. |

Check what a unit can do with `device.supports("<capability>")`, rather than comparing version numbers.

### Identity

Each unit has a 16-character USB serial such as `A1B2C3D4E5F6V200`:

- **The first 12 characters are the unit's `identity`:** a hardware ID that never changes.
- The last 4 characters name the firmware (`V200` = 2.0, `V201` = 2.1), so they change when it's updated.

**Store anything per unit under `identity`, never under the serial.**

---

## 2. Adding AuxBoxKit

### Apple platforms (Swift Package Manager)

In Xcode, choose **File → Add Package Dependencies…**, enter `https://github.com/OnSongLLC/AuxBoxKit`, and add the
**AuxBoxKit** product to your app target. In a `Package.swift`:

```swift
.package(url: "https://github.com/OnSongLLC/AuxBoxKit", from: "1.6.2")
```

- **Platforms:** iOS / iPadOS 14, Mac Catalyst 14, macOS 11.
- **Dependencies:** none outside the system: CoreMIDI, GameController, CryptoKit, Foundation, and IOKit on the Mac.
- **Permissions:** none on iOS. A sandboxed Mac app that wants to reach firmware older than 2.0 over HID needs the
  `com.apple.security.device.usb` entitlement.

```swift
import AuxBoxKit          // Swift
@import AuxBoxKit;        // Objective-C
```

### Android

```kotlin
// settings.gradle.kts
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven("https://raw.githubusercontent.com/OnSongLLC/AuxBoxKit/main/maven")
    }
}

// app/build.gradle.kts
dependencies { implementation("com.onsongapp:auxboxkit:1.6.2") }
```

- **Requirements:** minSdk 26. No third-party dependencies: `android.media.midi`, `android.hardware.usb` and `org.json`.
- **Manifest:** the library adds `INTERNET` (for `fetchProductInfo`), and declares MIDI and USB host as optional features.

The API mirrors the Swift one: the same class names and methods, with `JSONObject` in place of dictionaries and
callbacks on the main thread.

```kotlin
import com.onsongapp.auxboxkit.*

AuxBoxManager.shared.onPress = { press ->
    if (press.state == AuxBoxPressState.DOWN) perform(actionFor = press.identity, press.button.id)
}
AuxBoxManager.shared.start(context)

// In the Activity: Keyboard mode's keys become presses and aren't also handled as keys
override fun dispatchKeyEvent(event: KeyEvent) =
    AuxBoxManager.shared.handleKey(event) || super.dispatchKeyEvent(event)
```

**Firmware before 2.0** has no SysEx. The kit then uses USB control requests, which need USB permission for the
AuxBox: ask with `UsbManager.requestPermission`, then call `AuxBoxManager.shared.refresh()`.

**Apps that open MIDI devices themselves.** Android lets one client at a time write to a MIDI port. If your app
opens every MIDI device, set `managesMidi = false` before `start` and hand the AuxBox over:

```kotlin
if (AuxBoxManager.isAuxBox(info)) {
    val control = AuxBoxManager.controlPortIndex(info, input = true)
    AuxBoxManager.shared.attachMidi(info) { bytes -> inputPorts[control].send(bytes, 0, bytes.size) }
}
// Bytes from the port at controlPortIndex(info, input = false):
AuxBoxManager.shared.midiReceived(info, bytes, offset, count)
// When the device goes away:
AuxBoxManager.shared.detachMidi(info)
```

The AuxBox's switches arrive as presses whatever its mode. If your app also handles MIDI and shouldn't react to
them twice, skip its SysEx (`AuxBoxSysEx.isAuxBoxMessage`) and footswitch CCs
(`footswitchButton(info, channel, controller) != null`).

---

## 3. Getting started

Everything happens on the **main queue**: notifications, completions and presses.

```swift
import AuxBoxKit

let auxBox = AuxBoxManager.shared

// 1. Presses, whatever mode the AuxBox is in
auxBox.onPress = { press in
    guard press.state == .down else { return }
    print("\(press.identity): \(press.button.id)")      // "A1B2C3D4E5F6: left"
}

// 2. Connects and disconnects
NotificationCenter.default.addObserver(forName: AuxBoxManager.didChangeDevicesNotification,
                                       object: nil, queue: .main) { note in
    guard let device = note.object as? AuxBoxDevice else { return }
    print(device.isConnected ? "Connected firmware \(device.firmwareVersion ?? "?")" : "Disconnected")
}

// 3. Start looking (once, at launch)
auxBox.start()
```

### The objects

**`AuxBoxManager.shared`** finds AuxBoxes and remembers every unit it has seen, so an unplugged unit keeps its
details. It provides:

- `devices`: every known unit;
- `connectedDevices` and `connectedDevice`;
- `device(identity:)` and `forget(_:)`;
- `onPress`, plus `didPressNotification` (whose `userInfo[AuxBoxManager.pressKey]` is the press);
- `didChangeDevicesNotification`.

**`AuxBoxDevice`** is one unit.

- **What it is:** `identity`, `serial`, `firmwareVersion`, `revision` / `hardwareRevision`, `capabilities`, `footswitch`.
- **Its state:** `isConnected`, `lastSeen` and `canChangeSettings`.
- **Its settings:** `value(for:)`, `options(for:)`, `setValue(_:for:)` and `observe(_:)`, by the keys in
  `AuxBoxSetting` (see [the next section](#4-settings)).
- **What else you can ask of it:** `resetToFactoryDefaults`, `refresh` and `updateFirmware`.
- **When anything about it changes:** it posts `AuxBoxDevice.didChangeNotification`.

**`AuxBoxPress`** is one switch going down or up. It has:

- `identity`;
- `button` (`.left`, `.right` or `.both`, with ids `"left"`, `"right"` and `"both"`);
- `state` (`.down` or `.up`);
- `source` (`.sysex`, `.midi` or `.keyboard`), for your information only.

### Storing actions per switch

Key what a switch does by the unit and the button, never by the key or CC it sends:

```swift
let key = "\(press.identity)-\(press.button.id)"      // "A1B2C3D4E5F6-both"
```

### Keyboard mode: don't handle a press twice

In Keyboard mode the operating system also gives your app the AuxBox's keys. Where your app handles keys,
skip the ones from the AuxBox:

```swift
override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
    for press in presses {
        if let key = press.key,
           AuxBoxManager.shared.handleKey(page: 7, usage: key.keyCode.rawValue, isDown: true) {
            continue                    // the AuxBox's switch: it arrives as an AuxBoxPress
        }
        // … your own key handling
    }
}
```

`handleKey` returns `true` only when an AuxBox in Keyboard mode is connected and the key is one of its switches,
so ordinary keyboards are left alone. AuxBoxKit also watches the AuxBox's keys through GameController
(`capturesKeyboard`, on by default).

---

## 4. Settings

Settings are key-value pairs. The keys are in `AuxBoxSetting`:

| Key | Value | What it is |
|---|---|---|
| `output` | `String`: an option id | The XLR outputs' level preset: `pro` (+7 dBu), `line` (+2 dBu, default), `consumer` (−10 dBV), `mic` (−20 dBu), `custom` |
| `outputLevel` | `Double`, dBu | The outputs' level. Setting it selects `custom`. |
| `input` | `String`: an option id | The input's gain preset (the jack's tip): `hot` (−6 dB), `line` (0 dB, default), `passive` (+6 dB), `mic` (+27 dB), `custom` |
| `inputGain` | `Double`, dB | The input's gain, −20 to +40 in 0.5 dB steps. Setting it selects `custom`. |
| `input2` | `String`: an option id | The ring input's gain preset, like `input` (firmware 2.1+; used by split mode). |
| `inputGain2` | `Double`, dB | The ring input's gain. Setting it selects `custom` (2.1+). |
| `inputMode` | `String`: an option id | How the jack's two conductors reach the host: `balanced` (shown as Mono), `stereo`, `split`, `mono-tip`, `mono-ring`, `mono-sum` (2.1+). Changing it restarts the AuxBox. |
| `footswitchMode` | `String` | `sysex` (default), `midi` or `hid`. Changing it restarts the AuxBox. |
| `midiChannel` | `Int`, 1–16 | MIDI mode's channel. Setting it selects MIDI mode. |
| `midiControllers` | `[Int]`, `[left, right, both]` | MIDI mode's controller numbers. Setting them selects MIDI mode. |
| `keys` | `[String]`, `[left, right, both]` | Keyboard mode's keys, as option ids. Setting them selects Keyboard mode. |
| `bothWait` | `Int`, 0–250 ms | How long a lone press waits for the other switch (firmware 2.0+). |

AuxBoxKit reads every setting when a unit connects, so values are there when you need them:

```swift
let preset = device.value(for: AuxBoxSetting.output) as? String          // "line"
let level  = device.value(for: AuxBoxSetting.outputLevel) as? Double     // 2.0
```

`value(for:)` is `nil` until the unit has been read, and for settings its firmware doesn't have.

### The choices

`output`, `input`, `input2`, `inputMode`, `footswitchMode` and `keys` have a list of choices. Build your pickers
from it, never from hard-coded levels: the firmware owns the options and their labels.

```swift
for option in device.options(for: AuxBoxSetting.input) {
    let current = option.id == device.value(for: AuxBoxSetting.input) as? String
    print(current ? "✓" : " ", option.label)
}
//   Hot Instrument / Pro Line (-6 dB)
// ✓ Line / Active Pickup (0 dB)
//   Passive Pickup (+6 dB)
//   Microphone (+27 dB)
//   Custom (+0.0 dB)
```

Each `AuxBoxOption` has an `id` (what you set), a `label` (ready to show) and, for levels, a `level`. `inputMode`
options also carry `channels` (1 or 2 USB capture channels) and `sliders` (how many input-volume sliders the host
shows), so you can lay out a mixer before the mode change finishes re-enumerating.

### Changing a setting

```swift
device.setValue("passive", for: AuxBoxSetting.input) { error in
    if let error { show(error.localizedDescription) }
}
device.setValue(18.5, for: AuxBoxSetting.inputGain)                       // selects the custom gain
```

The AuxBox applies it at once and keeps it when unplugged. The completion runs on the main queue:

| `error` | Means |
|---|---|
| `nil` | Done. `value(for:)` and observers already have the new value. |
| `AuxBoxError.device(code: "bad_value", …)` | An unknown option, a value out of range, or the wrong type |
| `AuxBoxError.unsupported` | This firmware can't do it |
| `AuxBoxError.timeout` | The AuxBox didn't answer within 2 seconds |
| `AuxBoxError.notConnected` | It isn't connected, or disconnected while waiting |

Errors have a `localizedDescription` you can show.

### Observing a setting

```swift
let observation = device.observe(AuxBoxSetting.output) { value in
    outputCell.detail = device.options(for: AuxBoxSetting.output).first { $0.id == value as? String }?.label
}
// … keep `observation`; it stops when released or cancelled
```

The handler runs on the main queue whenever the value changes, however it changed: your app, another app, or the
unit being read again after it reconnects.

### Changes that restart the AuxBox

Changing **`footswitchMode`** (including setting `midiChannel`, `midiControllers` or `keys` from another mode) or
**`inputMode`** changes how the AuxBox appears over USB, so it restarts. It disconnects about 300 ms after replying
and comes back a second or two later — `inputMode` with a new input-channel count, so re-read the audio device.

- `resetToFactoryDefaults` also restarts when the AuxBox wasn't already in SysEx mode. Its completion says so.
- `loadScenario` restarts it only when the scenario uses another footswitch or input mode. Its completion says so.
- Watch `didChangeDevicesNotification` for the unit to come back (same `identity`, `isConnected == true`).
- Levels, gain, controllers and keys within the current mode never restart it.

### Other calls

| Call | Does |
|---|---|
| `resetToFactoryDefaults { restarting, error in … }` | Restores every setting and, on 2.1, erases every saved scenario: the unit is clean to hand on. |
| `resetCurrentSettings { restarting, error in … }` | Restores every setting but keeps the saved scenarios (2.1). A loaded scenario stays loaded, with unsaved changes. |
| `isListeningForButtons` | Every press arrives as an event, whatever the mode (see [below](#press-the-switch-you-want-to-set-up)). |
| `refresh()` | Reads the unit and its settings again. |
| `updateFirmware(_:progress:completion:)` | Installs firmware (see [below](#firmware-updates-18-and-later)). |

### Scenarios (2.1 and later)

A scenario is a named copy of all the settings above — input mode and gains, output level, footswitch, the
both-switch wait — saved on the AuxBox itself, so a player can keep one per room or rig ("Pub", "Church") and switch
between them from any app. There is always a live set of settings; scenarios are optional saved copies of it. Up to
8 (`AuxBoxDevice.maximumScenarios`), names up to 24 bytes. Check `supports("scenario")` first.

```swift
for scenario in device.scenarios {                       // slot order; read on connecting
    print(scenario.name, scenario.id == device.currentScenario?.id ? "(loaded)" : "")
}
if device.hasUnsavedScenarioChanges { /* badge "Unsaved changes"; offer Save and Save As */ }

device.saveScenario(named: "Church") { scenario, error in … }   // Save As: a new one, which becomes current
device.saveCurrentScenario { error in … }                         // Save: over the current one, keeping its name
device.loadScenario(scenario.id) { restarting, error in … }       // replaces the settings; may restart
device.renameScenario(scenario.id, to: "Big Room") { error in … }
device.deleteScenario(scenario.id) { error in … }                 // the settings stay; none is current after
```

- **`currentScenario`** is the one the settings were loaded from or saved as; nil when none is (never chosen, deleted,
  or after a factory reset).
- **`hasUnsavedScenarioChanges`** turns on when a setting changes after loading or saving, from any app. A change made
  with the computer's own volume slider shows after `refresh()`.
- **Errors** arrive as device errors: `full` (all 8 used: delete one first), `bad_state` (`saveCurrentScenario` with
  none current: use Save As), `bad_value` (no such scenario, or the name is too long).
- **Changes** post `AuxBoxDevice.didChangeNotification` (Android: `onDeviceChanged`) like settings do; read the
  properties again then.
- **Suggested UI:** a scenario picker, a manage sheet (Save, Save As, Rename, Delete), an "unsaved changes" mark, and
  two reset actions: "Reset Settings" (keeps the scenarios) and "Factory Reset" (erases them too), each with a confirmation.

On Android the same calls are extensions on `AuxBoxDevice`: `scenarios`, `currentScenario`,
`hasUnsavedScenarioChanges`, `saveScenario(name)`, `saveCurrentScenario()`, `loadScenario(id)`,
`renameScenario(id, name)`, `deleteScenario(id)`, `resetCurrentSettings()`; `AuxBoxScenario.MAXIMUM` is the limit.

### Objective-C

```objc
AuxBoxDevice *device = AuxBoxManager.shared.connectedDevice;
if (device.canChangeSettings) {
    [device setValue:@"consumer" forSetting:AuxBoxSetting.output completion:^(NSError *error) {
        if (error) { NSLog(@"%@", error.localizedDescription); return; }
        NSLog(@"%@", [device valueForSetting:AuxBoxSetting.output]);       // "consumer"
    }];
}
self.observation = [device observeSetting:AuxBoxSetting.inputGain handler:^(id value) {
    NSLog(@"Gain is now %@ dB", value);
}];
```

### Kotlin

```kotlin
val device = AuxBoxManager.shared.connectedDevice ?: return
println(device.value(AuxBoxSetting.OUTPUT))                          // "line"
device.options(AuxBoxSetting.OUTPUT).forEach { println(it.label) }
device.setValue(AuxBoxSetting.INPUT_GAIN, 18.5) { error ->
    when (error) {
        null -> {}
        is AuxBoxException.Device -> println("${error.code}: ${error.message}")
        else -> println(error.message)
    }
}
val observation = device.observe(AuxBoxSetting.OUTPUT) { value -> println("Output is now $value") }
// observation.cancel() when the screen goes away
```

---

## 5. Common tasks

### A settings screen

```swift
guard let device = AuxBoxManager.shared.connectedDevice, device.canChangeSettings else {
    return showNotConnected()
}
outputOptions = device.options(for: AuxBoxSetting.output)
inputOptions  = device.options(for: AuxBoxSetting.input)

// Keep it current, whoever changes a setting
observations = [AuxBoxSetting.output, AuxBoxSetting.input].map { key in
    device.observe(key) { [weak self] _ in self?.tableView.reloadData() }
}
```

### "Press the switch you want to set up"

While listening, every press arrives as an event whatever the mode. The firmware stops after 10 seconds without
renewal, so a crashed app can't leave it on.

```swift
device.isListeningForButtons = true          // on screen appear
// presses arrive through onPress / didPressNotification
device.isListeningForButtons = false         // on screen disappear
```

### Instant presses vs. a "Both" action

A foot never lands on both switches at once. So by default a lone press waits **50 ms** for the other switch:
pressing both doesn't fire left or right first. If your app assigns nothing to Both, turn the wait off:

```swift
device.setValue(hasBothAction ? 50 : 0, for: AuxBoxSetting.bothWait)
```

The AuxBox saves the value, so set it when a unit connects and whenever the user's assignments change.

### Firmware updates (2.0 and later)

```swift
guard device.canUpdateFirmware else { return }        // firmware 2.0+
device.updateFirmware(image, progress: { fraction in
    progressView.progress = Float(fraction)
}, completion: { error in
    // nil: installed. The AuxBox restarts into the new firmware and reconnects in a few seconds.
})
```

- `image` is the app image (`auxbox.bin`) only.
- The transfer takes about 18 seconds.
- It is safe to interrupt: the AuxBox writes into its spare slot and switches only after the image checks out.

---

## 6. Troubleshooting

| Symptom | Likely cause |
|---|---|
| No `connectedDevice` on iPad | Firmware before 2.0 has no SysEx. Update it once from a Mac with OnSong. |
| Every request times out | Another app is holding the AuxBox's HID interface (Mac), or the unit is restarting after a mode change. |
| Presses arrive twice in Keyboard mode | Your key handling isn't calling `handleKey` / `isAuxBoxKey`. |
| Left or right fires just before Both | The both-switch wait is 0. Set it to 50 when something is assigned to Both. |
| Keyboard-mode Both (Eject) never arrives | GameController doesn't report Eject. Pass it to `handleKey(page: 12, usage: 0xB8, isDown:)` if your app sees it. |
