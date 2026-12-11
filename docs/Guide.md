# AuxBoxKit Developer Guide

This guide is for app developers who want to work with the OnSong® AuxBox. It covers:

- what the AuxBox is and what it can do;
- how AuxBoxKit finds an AuxBox and reports its footswitch presses;
- how to read and change its settings with `send` and its helpers.

AuxBoxKit is distributed as binaries: an XCFramework through Swift Package Manager, and an AAR through Maven.

---

## 1. What the AuxBox is

The AuxBox is a small USB-C audio interface with two footswitches, made for musicians using an iPad, iPhone,
Mac or Android device on stage. It has three parts:

| Part | What it does |
|---|---|
| **Audio in** | One instrument or microphone input, with adjustable gain, sent to the host as a USB audio input. |
| **Audio out** | Line output to a PA, amp or mixer, with calibrated level presets. |
| **Two footswitches** | Left and right. Pressing both together is a third switch, **Both**. |

The AuxBox runs its own firmware on an ESP32-S3 and keeps its settings when unplugged. Hosts reach those settings
through a small JSON **control protocol**, which AuxBoxKit wraps.

### The footswitches: three modes

What the switches send depends on the AuxBox's **footswitch mode**:

| Mode | id | The AuxBox sends | Good for |
|---|---|---|---|
| **OnSong** (default since firmware 1.8) | `onsong` | A SysEx event per press, only to apps that talk to it | Apps using AuxBoxKit. Nothing else reacts, and iPadOS keeps its on-screen keyboard. |
| **MIDI** | `midi` | A Control Change per switch (default channel 1, CC 80 / 82 / 81) | DAWs and apps with MIDI Learn |
| **Keyboard** | `hid` | A key per switch (default Arrow Up / Arrow Down / Eject) | Apps that only understand page-turner keys |

**AuxBoxKit hides this from you.** Whatever the mode, every press reaches your app as an `AuxBoxPress`
with `left`, `right` or `both`. If a user changes the mode, your app keeps working.

### Firmware versions

| Firmware | What it adds for apps |
|---|---|
| 1.5–1.7 | Settings over USB HID. Mac only (and Android, through USB control requests). |
| **1.8** | Settings over **MIDI SysEx**, on every platform including iPadOS: OnSong mode, switch events, the both-switch wait, firmware updates without a cable change, and the stored hardware revision. |

Check what a unit can do with `device.supports("<capability>")`, rather than comparing version numbers.

### Identity

Each unit has a 16-character USB serial such as `A1B2C3D4E5F6V108`:

- **The first 12 characters are the unit's `identity`:** its chip ID, which never changes.
- The last 4 characters name the firmware (`V108` = 1.8), so they change when it's updated.

**Store anything per unit under `identity`, never under the serial.**

---

## 2. Adding AuxBoxKit

### Apple platforms (Swift Package Manager)

In Xcode, choose **File → Add Package Dependencies…**, enter `https://github.com/OnSongLLC/AuxBoxKit`, and add the
**AuxBoxKit** product to your app target. In a `Package.swift`:

```swift
.package(url: "https://github.com/OnSongLLC/AuxBoxKit", from: "1.0.0")
```

- **Platforms:** iOS / iPadOS 14, Mac Catalyst 14, macOS 11.
- **Dependencies:** none outside the system: CoreMIDI, GameController, CryptoKit, Foundation, and IOKit on the Mac.
- **Permissions:** none on iOS. A sandboxed Mac app that wants to reach firmware older than 1.8 over HID needs the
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
dependencies { implementation("com.onsongapp:auxboxkit:1.0.1") }
```

- **Requirements:** minSdk 26. No third-party dependencies: `android.media.midi`, `android.hardware.usb` and `org.json`.
- **Manifest:** the library adds `INTERNET` (for `fetchProductInfo`), and declares MIDI and USB host as optional features.

The API mirrors the Swift one: the same class names and methods, with `JSONObject` in place of dictionaries and
callbacks on the main thread.

```kotlin
import com.onsongapp.auxboxkit.*

AuxBoxManager.shared.onPress = { press ->
    if (press.isDown) perform(actionFor = press.identity, press.button.id)
}
AuxBoxManager.shared.start(context)

// In the Activity: Keyboard mode's keys become presses and aren't also handled as keys
override fun dispatchKeyEvent(event: KeyEvent) =
    AuxBoxManager.shared.handleKey(event) || super.dispatchKeyEvent(event)
```

**Firmware before 1.8** has no SysEx. The kit then uses USB control requests, which need USB permission for the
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
    guard press.isDown else { return }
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
- **Its state:** `isConnected`, `lastSeen`, `canChangeSettings`, and `settings`, which holds the last value read or
  written for each key.
- **What you can ask of it:** `send`, `get`, `list`, `set`, `resetToFactoryDefaults`, `setBothWait`, `refresh`,
  `updateFirmware` and `fetchProductInfo`.
- **When it changes:** it posts `AuxBoxDevice.didChangeNotification`. When a setting changed, its
  `userInfo[AuxBoxDevice.settingKey]` names which one.

**`AuxBoxPress`** is one switch going down or up. It has:

- `identity`;
- `button` (`.left`, `.right` or `.both`, with ids `"left"`, `"right"` and `"both"`);
- `isDown`;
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

## 4. Sending messages

Every setting and command goes through one call:

```swift
device.send(_ request: [String: Any], completion: ((_ reply: [String: Any]?, _ error: Error?) -> Void)?)
```

- **`request`** is one JSON object, always with a `"cmd"` (see [the commands](#the-commands)).
- **The completion** gets the AuxBox's reply, or an error, on the main queue.

### What happens on a send

1. **Queued.** AuxBoxKit sends one request at a time, so you can call `send` several times in a row, and the
   replies come back in order.
2. **Framed and sent.** The JSON goes out as a MIDI SysEx message on the AuxBox's "Control" port:
   `F0 00 02 24 01 01 01 <JSON> F7`. On a Mac with older firmware it goes over USB HID. The framing is the
   same either way.
3. **The AuxBox answers.** Every request gets exactly one reply, usually within 10 ms.
4. **The reply is absorbed.** If the reply carries `output`, `input` or `footswitch`, AuxBoxKit updates
   `device.settings` (and `device.footswitch`) and posts `AuxBoxDevice.didChangeNotification` before calling your
   completion. Screens that observe the device stay current, whoever sent the request.
5. **Your completion runs:**

| The AuxBox… | `reply` | `error` |
|---|---|---|
| answered `{"ok":true, …}` | the whole reply | `nil` |
| answered `{"ok":false,"err":…,"msg":…}` | `nil` | `AuxBoxError.device(code:message:)` |
| didn't answer within 2 seconds | `nil` | `AuxBoxError.timeout` |
| isn't connected, or disconnected while waiting | `nil` | `AuxBoxError.notConnected` |

Errors have a `localizedDescription` you can show. For `.device`, it is the AuxBox's own `msg`.

### Real exchanges

Except where marked, these replies were captured from an AuxBox running firmware 1.8. The serial is a placeholder.

**Who are you?**
```swift
device.send(["cmd": "hello"]) { reply, error in … }
```
```json
{"ok":true,"proto":1,"fw":"1.8","model":"auxbox","serial":"A1B2C3D4E5F6V108","revision":"2027",
 "slot":"ota_0","caps":["output","footswitch","input","diag","bootloader","sysex","events","key",
 "bothwait","update","revision"]}
```
AuxBoxKit sends `hello` itself when a unit connects. Read `firmwareVersion` and `capabilities` from the device
rather than sending it again.

**Read a setting**
```swift
device.get("output") { reply, error in
    let output = reply?["output"] as? [String: Any]
    print(output?["label"] ?? "?")                     // "Line Input (+2 dBu)"
}
```
```json
{"ok":true,"output":{"id":"line","label":"Line Input (+2 dBu)","index":1}}
```

**List the choices** (build your picker from this; never hard-code levels)
```swift
device.list("input") { reply, error in
    guard let options = reply?["options"] as? [[String: Any]],
          let current = reply?["current"] as? String else { return }
    for option in options {
        let id = option["id"] as! String
        print(id == current ? "✓" : " ", option["label"] ?? id)
    }
}
```
```json
{"ok":true,"options":[
  {"id":"hot","label":"Hot Instrument / Pro Line (-6 dB)","db":-6},
  {"id":"line","label":"Line / Active Pickup (0 dB)","db":0},
  {"id":"passive","label":"Passive Pickup (+6 dB)","db":6},
  {"id":"mic","label":"Microphone (+27 dB)","db":27},
  {"id":"custom","label":"Custom (+0.0 dB)","db":0}],
 "current":"line"}
```

**Change a setting** (applied at once and saved on the AuxBox)
```swift
device.set("input", values: ["id": "custom", "db": 18.5]) { reply, error in
    if let error { return show(error.localizedDescription) }
    // device.settings["input"] is already updated, and didChangeNotification has been posted
}
```
```json
{"ok":true,"input":{"id":"custom","label":"Custom (+18.5 dB)","db":18.5,"index":4}}
```
(Not captured, so the test unit's input wasn't changed: this is the reply the firmware documents.)

**A value the AuxBox refuses**
```swift
device.set("output", values: ["id": "loud"]) { reply, error in
    // reply == nil
    // error == AuxBoxError.device(code: "bad_value", message: "unknown output id")
}
```
```json
{"ok":false,"err":"bad_value","msg":"unknown output id"}
```

**A command this firmware doesn't know**
```json
→ {"cmd":"frobnicate"}
← {"ok":false,"err":"bad_request","msg":"unknown cmd"}
```
Check `device.supports(…)` first, so the user never sees this.

### The helpers are `send`

| Helper | Sends |
|---|---|
| `get("output")` | `{"cmd":"get","key":"output"}` |
| `list("output")` | `{"cmd":"list","key":"output"}` |
| `set("output", values: ["id": "line"])` | `{"cmd":"set","key":"output","id":"line"}` |
| `resetToFactoryDefaults()` | `{"cmd":"reset"}` |
| `setBothWait(milliseconds: 0)` | `{"cmd":"bothwait","ms":0}`. Fails with `.unsupported` before firmware 1.8. |
| `isListeningForButtons = true` | `{"cmd":"events","on":true}`, renewed every 5 seconds until you set it back to `false` |
| `refresh()` | `hello`, then `get footswitch` |

Use `send` directly for anything else, including commands added in later firmware:

```swift
device.send(["cmd": "key", "id": "eject"])   // Keyboard mode: tap Eject to bring back iPadOS's on-screen keyboard
```

### The commands

| `cmd` | Fields | Does | Capability |
|---|---|---|---|
| `hello` | | Identifies the unit: `fw`, `serial`, `revision`, `caps` | always |
| `list` | `key` (optional) | Without `key`: the settings this firmware has. With `key`: its `options` and `current` | always |
| `get` | `key` | The setting's current option: `id`, `label`, `index` and key-specific fields | always |
| `set` | `key`, `id`, key-specific fields | Selects an option and saves it. The reply is the new value | always |
| `reset` | | Restores every setting. May reply `restart: true` | always |
| `events` | `on` | Switch presses as events in every mode, for 10 seconds per request | `events` |
| `key` | `id` | Taps a key, as if a switch sent it (Keyboard mode only) | `key` |
| `bothwait` | `ms` (optional, 0–250) | Reads or sets the both-switch wait | `bothwait` |
| `update` | | Installs firmware: use `updateFirmware` rather than sending it yourself | `update` |

**Settings (`key`):**

| Key | Options | Extra fields |
|---|---|---|
| `output` | `pro` (+7 dBu), `line` (+2 dBu, default), `consumer` (−10 dBV), `mic` (−20 dBu), `custom` | `custom`: `dbu` |
| `input` | `hot` (−6 dB), `line` (0 dB, default), `passive` (+6 dB), `mic` (+27 dB), `custom` | `custom`: `db`, −20 to +40 in 0.5 dB steps |
| `footswitch` | `onsong` (default), `midi`, `hid` | `midi`: `channel` (1–16), `cc` as `[left, right, both]`. `hid`: `keys` as `[left, right, both]`, from `list footswitch`'s `choices` |

Build pickers from `list`, not from this table: the firmware owns the options and their labels.

**Errors** come back as `AuxBoxError.device(code:message:)`, with these codes:

| Code | Means |
|---|---|
| `bad_request` | Unknown command, or the request isn't valid JSON |
| `bad_value` | An unknown option id, or a value out of range |
| `unsupported` | This firmware or footswitch mode can't do it |

### Replies that restart the AuxBox

Changing the **footswitch mode** changes how the AuxBox appears over USB, so the AuxBox restarts:

```swift
device.set("footswitch", values: ["id": "midi"]) { reply, error in
    if reply?["restart"] as? Bool == true {
        showReconnecting()          // it disconnects in ~300 ms and comes back a second or two later
    }
}
```

- `reset` also restarts when the AuxBox wasn't already in OnSong mode.
- Watch `didChangeDevicesNotification` for the unit to come back (same `identity`, `isConnected == true`), and
  don't send anything in between.
- Changing keys, CCs, levels or gain never restarts.

### Objective-C

```objc
AuxBoxDevice *device = AuxBoxManager.shared.connectedDevice;
if (device.canChangeSettings) {
    [device set:@"output" values:@{@"id": @"consumer"} completion:^(NSDictionary *reply, NSError *error) {
        if (error) { NSLog(@"%@", error.localizedDescription); return; }
        NSLog(@"%@", reply[@"output"][@"label"]);       // "Aux Input (-10 dBV)"
    }];
}
```

### Kotlin

```kotlin
val device = AuxBoxManager.shared.connectedDevice ?: return
device.send(JSONObject().put("cmd", "get").put("key", "output")) { reply, error ->
    when (error) {
        null -> println(reply?.optJSONObject("output")?.optString("label"))
        is AuxBoxException.Device -> println("${error.code}: ${error.message}")
        else -> println(error.message)
    }
}
```

---

## 5. Common tasks

### A settings screen

```swift
guard let device = AuxBoxManager.shared.connectedDevice, device.canChangeSettings else {
    return showNotConnected()
}
device.list("output") { reply, _ in self.outputOptions = reply?["options"] as? [[String: Any]] ?? [] }
device.list("input")  { reply, _ in self.inputOptions  = reply?["options"] as? [[String: Any]] ?? [] }

// Keep it current, whoever changes a setting
NotificationCenter.default.addObserver(self, selector: #selector(deviceChanged(_:)),
                                       name: AuxBoxDevice.didChangeNotification, object: device)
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
device.setBothWait(milliseconds: hasBothAction ? 50 : 0)
```

The AuxBox saves the value, so set it when a unit connects and whenever the user's assignments change.

### Firmware updates (1.8 and later)

```swift
guard device.canUpdateFirmware else { return }        // firmware 1.8+
device.updateFirmware(image, progress: { fraction in
    progressView.progress = Float(fraction)
}, completion: { error in
    // nil: installed. The AuxBox restarts into the new firmware and reconnects in a few seconds.
})
```

- `image` is the app image (`auxbox.bin`) only.
- The transfer takes about 18 seconds.
- It is safe to interrupt: the AuxBox writes into its spare slot and switches only after the image checks out.

### Registration and hardware revision

With an OnSong account's API token:

```swift
AuxBoxManager.shared.apiToken = token
device.fetchProductInfo { info, error in
    print(info?.isRegistered, info?.isMine, info?.revision)
}
```

---

## 6. Troubleshooting

| Symptom | Likely cause |
|---|---|
| No `connectedDevice` on iPad | Firmware before 1.8 has no SysEx. Update it once from a Mac with OnSong. |
| Every request times out | Another app is holding the AuxBox's HID interface (Mac), or the unit is restarting after a mode change. |
| Presses arrive twice in Keyboard mode | Your key handling isn't calling `handleKey` / `isAuxBoxKey`. |
| Left or right fires just before Both | The both-switch wait is 0. Set it to 50 when something is assigned to Both. |
| Keyboard-mode Both (Eject) never arrives | GameController doesn't report Eject. Pass it to `handleKey(page: 12, usage: 0xB8, isDown:)` if your app sees it. |
