# AuxBoxKit

The SDK for the **OnSong® AuxBox**: a USB-C audio interface with two footswitches for musicians on stage. With
AuxBoxKit, your app can:

- find an AuxBox, and remember each unit it has seen;
- get its footswitch presses as **Left**, **Right** and **Both**, whatever the AuxBox is set to send;
- read and change its settings (output level, input gain, footswitch mode) and update its firmware.

**Start with the [Developer Guide](docs/Guide.md).**

## Install

**iOS, iPadOS, Mac Catalyst, macOS (Swift Package Manager).** In Xcode, choose **File → Add Package
Dependencies…** and enter:

```
https://github.com/OnSongLLC/AuxBoxKit
```

Or, in a `Package.swift`: `.package(url: "https://github.com/OnSongLLC/AuxBoxKit", from: "1.6.2")`.

**Android (Maven).**

```kotlin
// settings.gradle.kts, in dependencyResolutionManagement.repositories
maven("https://raw.githubusercontent.com/OnSongLLC/AuxBoxKit/main/maven")

// app/build.gradle.kts
implementation("com.onsongapp:auxboxkit:1.6.2")
```

## A first look (Swift)

```swift
import AuxBoxKit

AuxBoxManager.shared.onPress = { press in
    guard press.state == .down else { return }
    print("\(press.identity): \(press.button.id)")   // "A1B2C3D4E5F6: left"
}
AuxBoxManager.shared.start()
```

## What's here

This repository has the published binaries and documentation only:

- `Package.swift`: the Swift package, which downloads `AuxBoxKit.xcframework.zip` from this repository's releases;
- `maven/`: the Android library, as a Maven repository;
- `web/`: the `@onsong/auxbox-web` package (Web MIDI SDK for browsers), as its built files;
- `docs/`: the developer guide.

## License

AuxBoxKit is licensed under the [AuxBoxKit SDK License Agreement](LICENSE.md).

Copyright © 2026 OnSong LLC. All rights reserved.
