export const en = {
  app: {
    name: "Ratspeak LoRa",
    skipToContent: "Skip to content",
    pageFailed: {
      title: "This page could not be shown",
      text: "The site may have been updated, or the connection dropped. Reload the page to try again.",
      reload: "Reload the page",
    },
    leave: {
      title: "Leave while the site is working with the board?",
      text: "The site is working with the board: connecting to it, flashing it or changing its settings. Leaving now stops that halfway; in the middle of a flash the board will not work until it is flashed again. Stay until it finishes.",
      stay: "Stay on this page",
      leave: "Leave anyway",
    },
    nav: {
      label: "Main",
      home: "Home",
      flash: "Flash a board",
      downloads: "Downloads",
      help: "Help",
    },
    language: {
      label: "Language",
      en: "English",
      ru: "Русский",
    },
  },
  footer: {
    unofficial:
      "An unofficial build based on Reticulum, Ratspeak and URNS. It is not made or endorsed by those projects.",
    licenses:
      "The firmware is GPLv3 (source on the Downloads page); Ratspeak is under the Reticulum License. This site's code is MIT-licensed.",
  },
  common: {
    loading: "Loading…",
    units: {
      mhz: "{{value}} MHz",
      khz: "{{value}} kHz",
      dbm: "{{value}} dBm",
    },
    boardBusy:
      "The board is busy with another task on this site. Wait until it finishes.",
    version: "Version {{version}}",
    released: "Released {{date}}",
    size: "Size",
    sha256: "SHA-256",
    download: "Download",
    retry: "Try again",
    releaseMissing:
      "Nothing has been published yet. Come back once the first release is out.",
    releaseError: "Could not load the release information: {{message}}",
    debugBuild: "test build",
    mirror: "Mirror: GitHub",
  },
  home: {
    title: "Messages over LoRa radio, no internet needed",
    lead: "Ratspeak is a messenger built on Reticulum. With a small Heltec V4 radio board it talks over LoRa: kilometres of range, no mobile network, no internet, no servers.",
    unofficial:
      "This site offers an unofficial build: the Ratspeak app and the URNS board firmware with changes for Heltec V4 boards. It is not the official Reticulum, Ratspeak or URNS project.",
    ctaFlash: "Flash a board",
    ctaDownloads: "Get the app",
    howTitle: "How it works",
    how: {
      board: {
        title: "A board for each person",
        text: "Every phone or computer connects by Bluetooth to its own Heltec WiFi LoRa 32 V4 board.",
      },
      relay: {
        title: "Boards relay for each other",
        text: "The boards talk over LoRa and keep passing on other people's messages, even when their own phone is away.",
      },
      offline: {
        title: "Text, voice and radio calls",
        text: "About 3.9 kbit/s on air: enough for text, voice messages and a Radio call, where one person talks at a time like on a walkie-talkie. Ordinary calls need Wi-Fi or the internet.",
      },
    },
    stepsTitle: "Get started",
    steps: {
      flash:
        "Flash the firmware onto the board from this site (Chrome or Edge on a computer).",
      app: "Install the app on your Android phone or Mac.",
      pair: "In the app, add an RNode interface, pick the board and type the code it shows.",
    },
  },
  flash: {
    title: "Flash a Heltec V4 board",
    lead: "Install or update the Ratspeak firmware on a Heltec WiFi LoRa 32 V4 and change the board's settings, straight from the browser, over a USB cable.",
    release: {
      title: "Firmware",
      details:
        "Firmware {{version}} from commit {{commit}}, release {{release}}",
      noFirmware: "This release has no firmware.",
    },
    support: {
      title: "This browser cannot flash boards",
      insecureContext:
        "The page is not opened over HTTPS. Browsers only allow USB access on secure pages: open the https:// address of this site.",
      mobile:
        "Flashing needs a computer: phones and tablets cannot reach a board over USB from the browser. Open this page in Chrome or Edge on Windows, macOS or Linux.",
      noWebSerial:
        "Flashing uses Web Serial, which only Chrome, Edge and other Chromium browsers on a computer have. Open this page in Chrome or Edge.",
      browser: {
        firefox: "Firefox does not support Web Serial.",
        safari: "Safari does not support Web Serial.",
        chromium:
          "Web Serial is turned off in this browser, or it is too old: update it or try Chrome.",
        other: "This browser does not support Web Serial.",
      },
    },
    before: {
      title: "Before you start",
      cable: "Use a USB cable that carries data (some only charge).",
      app: "Disconnect the Ratspeak app from the board, or turn Bluetooth off on the phone: while an app is connected the board ignores USB.",
      programs:
        "Close other programs that use the board's port (Arduino IDE, serial monitors, esptool).",
      picker:
        "When the browser asks after “Connect”, pick the board's port: usually “USB JTAG/serial debug unit” or “Heltec”.",
    },
    mode: {
      title: "What to do",
      legend: "Flashing mode",
      recommended: "Recommended",
      update: {
        title: "Update firmware",
        text: "Writes the new firmware over the old one. The board keeps its settings, its Bluetooth pairings, its node identity and messages.",
      },
      fresh: {
        title: "Fresh install",
        text: "Erases the whole board first, then installs the firmware. For a new board, a board that ran other firmware, or one that does not work.",
        warning:
          "Erases everything on the board: settings, Bluetooth pairings (pair every phone and computer again), the node's identity and its messages.",
      },
    },
    start: "Flash",
    step2: "Step 2: flash",
    connectFirst: "Connect the board first (step 1).",
    confirmOtherBoard: {
      title: "Flash a board that is not a Heltec V4?",
      text: "The board reports another model. This firmware is made for the Heltec WiFi LoRa 32 V4 only and may not run on this board at all.",
      cancel: "Don't flash",
      confirm: "Flash it anyway",
    },
    recommend: {
      title: "Recommended: {{mode}}",
      sameFirmware:
        "The board already runs this release. An update writes it again and keeps the settings and pairings; usually nothing needs doing.",
      otherFirmware:
        "The board runs Ratspeak/RNode firmware. An update replaces it and keeps the settings and Bluetooth pairings.",
      olderBuild:
        "The board runs our build {{board}}, older than this release ({{release}}). An update brings it up to date and keeps the settings and Bluetooth pairings.",
      newerBuild:
        "The board runs our build {{board}}, newer than this release ({{release}}), probably a test build. An update goes back to this release and keeps the settings and Bluetooth pairings.",
      notOurBuild:
        "The board runs RNode firmware {{board}} that is not our build (upstream URNS, or ours from before builds had a version). An update installs ours and keeps the device info, settings and Bluetooth pairings; a fresh install is not needed for that.",
      noAnswer:
        "The board did not answer, so it is new, blank or runs other firmware (or an app holds it, see above). A fresh install sets it up from scratch.",
      otherBoardTitle: "Not a Heltec V4: do not flash this board",
      otherBoard:
        "This firmware is only for the Heltec WiFi LoRa 32 V4, and this board reports another model. Flashing would replace its working firmware with one that does not fit it. If you are sure it is a Heltec V4, choose a mode yourself; the site asks once more.",
      deviceInfoMissing:
        "The board has no device info. A fresh install sets it up whole: device info, firmware check and the network's radio settings.",
      deviceInfoInvalid:
        "The board's device info is damaged and locked; only a fresh install (which erases everything) can clear it.",
    },
    startAgain: "Flash again",
    confirmFresh: {
      title: "Erase the board completely?",
      text: "A fresh install deletes the board's settings, Bluetooth pairings, node identity and messages. This cannot be undone.",
      confirm: "Erase and install",
      cancel: "Cancel",
    },
    steps: {
      title: "Progress",
      download: "Download and check the files",
      connect: "Connect to the board's bootloader",
      erase: "Erase the flash",
      write: "Write the firmware",
      restart: "Wait for the board to start",
      deviceInfo: "Check the device info",
      firmwareHash: "Store the firmware hash and restart",
      radio: "Save the standard radio settings",
      status: {
        pending: "waiting",
        active: "in progress",
        done: "done",
      },
    },
    imageProgress: "{{name}} at {{offset}}: {{percent}} %",
    imageLabel: "{{name}} at {{offset}}",
    keepOpen: "Keep this page open and the board plugged in until it finishes.",
    portAgain: {
      title: "The board did not come back on its own",
      text: "It restarted and its USB port changed. Pick the board's port again to continue.",
      pick: "Pick the port again",
      cancel: "Stop",
    },
    done: {
      title: "Done: the board runs the new firmware",
      deviceInfoWritten:
        "The board had no device info, so it got a new one (without rnodeconf's signature; the board works the same).",
      next: "Now pair it in the Ratspeak app: add an RNode interface, pick the board (named “RNode XXXX”) and type the six-digit code the board shows.",
      radioSaved:
        "The standard radio settings (868.825 MHz, 125 kHz, SF7, CR 4/7, 14 dBm) are saved on the board, and its radio started.",
      freshNext:
        "After a fresh install, delete the old pairing for this board on your phone or Mac before pairing again.",
    },
    failed: {
      title: "Flashing stopped",
      boardSafe:
        "The board cannot be bricked this way: its bootloader is in ROM. Fix the cause and flash again.",
      log: "The log below shows every step and what the board answered. Copy or save it if you report the problem.",
      showLog: "Show the log",
      code: "Error code: {{code}}",
    },
    errors: {
      downloadFailed:
        "The firmware files could not be downloaded. Check the internet connection and try again.",
      fileCorrupt:
        "A downloaded file does not match the published checksum, so nothing was written. Reload the page and try again; if it keeps happening, report it.",
      portPicker:
        "The browser would not show the list of ports. Reload the page and try again; if it keeps happening, check that this site may use serial ports in the browser's site settings.",
      portBusy:
        "The port could not be opened: another program is using it. Close the Arduino IDE, serial monitors or another browser tab using the board, then try again.",
      bootloaderUnreachable:
        "The board did not answer the flasher. Put it into download mode: hold BOOT, press and release RST, release BOOT. Then try again. A charge-only cable gives the same error.",
      wrongChip:
        "This board has a {{chip}} chip, not the ESP32-S3 of a Heltec V4. Nothing was written.",
      disconnected:
        "The board was disconnected while working. Check the cable, plug the board in again and flash again.",
      portLost:
        "The board's port did not come back after the restart. Unplug the board, plug it in again and flash again.",
      boardSilent:
        "The firmware was written, but the board does not answer over USB. If the Ratspeak app is connected to it over Bluetooth, disconnect it (or turn Bluetooth off on the phone), then use “Store firmware hash” below.",
      deviceInfoLocked:
        "The board's device info is damaged and locked, so an update cannot fix it. Use “Fresh install”.",
      deviceInfoWriteFailed:
        "The board did not take its device info. The firmware is written; nothing else was changed. Unplug the board, plug it in again and flash again with the same choice.",
      firmwareMismatch:
        "After writing, the board reports running different firmware. Try a fresh install.",
      radioOff:
        "The firmware is installed, but the radio did not start, so the radio settings were not saved. Unplug the board, plug it in again and use “Apply standard settings” below.",
      hashNotKept:
        "The board did not keep the firmware hash. Disconnect any app from it and use “Store firmware hash” below.",
      unknown: "Something unexpected went wrong.",
    },
  },
  connect: {
    title: "Step 1: connect the board",
    lead: "Plug the board in and pick its port. The site only asks the board about itself: nothing is written and the board does not restart.",
    action: "Connect",
    busy: "Connecting…",
    asking: "Asking the board about itself…",
    recheck: "Check again",
    disconnect: "Disconnect",
    inUse: "The board is busy: the site is working with it.",
    unplugged: "The board was unplugged. Plug it in and connect again.",
    notBack:
      "The board did not come back on USB after restarting. Plug it in again and press Connect.",
    probeFailed:
      "The board stopped answering while the site asked it. Unplug it, plug it in again and press Connect.",
  },
  board: {
    model: "Board",
    heltecV4: "Heltec WiFi LoRa 32 V4",
    otherBoard: "another board (model {{model}})",
    unknown: "unknown",
    firmware: "Firmware",
    firmwareAnswers: "Ratspeak/RNode",
    thisRelease: "this release",
    otherRelease: "not this release",
    olderBuild: "older build than this release ({{release}})",
    newerBuild: "newer build than this release ({{release}})",
    notOurBuild: "not our build",
    check: "Firmware check",
    checkOk: "in place",
    checkMissing: "missing: use “Store firmware hash” below",
    deviceInfo: "Device info",
    deviceInfoValid: "in place (serial {{serial}})",
    deviceInfoMissing: "missing",
    deviceInfoInvalid: "damaged",
    radio: "Radio",
    radioNotSet: "not set",
    radioValues:
      "{{frequency}} MHz, {{bandwidth}} kHz, SF{{sf}}, CR {{cr}}, {{power}} dBm",
    radioStandard: "network standard",
    noAnswer: {
      title: "The board does not answer",
      app: "If the Ratspeak app is connected to it over Bluetooth, disconnect the app (or turn Bluetooth off on the phone), then press “Check again”.",
      blank:
        "A new or blank board, or one with other firmware, never answers: that is fine, choose Fresh install below.",
    },
  },
  tools: {
    title: "Board tools",
    lead: "For a board that already runs this firmware. Disconnect the Ratspeak app from the board first.",
    connectFirst: "Connect the board first (step 1).",
    noAnswer:
      "The board does not answer over USB, so the tools cannot work on it. See step 1: disconnect the app, or flash a blank board first.",
    hash: {
      title: "Store firmware hash",
      text: "If the app connects to the board but keeps reconnecting about every 20 seconds and no messages go over the radio, the board is probably missing its firmware check. This repairs it for the firmware the board runs now, then restarts the board.",
      action: "Store firmware hash",
      done: "Firmware hash stored; the board restarted with its checks passing.",
    },
    radio: {
      title: "Standard radio settings",
      text: "Saves the network's radio settings on the board and restarts it. Every board and app must use the same settings, or they hear nothing.",
      action: "Apply standard settings",
      done: "Settings saved; the board restarted on them.",
      radioOff:
        "The radio did not start, so nothing was saved. Store the firmware hash first, then try again.",
    },
    settings: {
      frequency: "Frequency",
      bandwidth: "Bandwidth",
      spreadingFactor: "Spreading factor",
      codingRate: "Coding rate",
      txPower: "TX power",
    },
    busy: "Working…",
    errorPrefix: "Did not work:",
  },
  boardSettings: {
    title: "Board settings",
    lead: "What the board's own menu sets, without pressing its button: the screen, Bluetooth, WiFi, the radio, the Reticulum node, GNSS and the time zone. Read the settings from the board, change what you need and save. Disconnect the Ratspeak app from the board first.",
    read: "Read settings",
    readAgain: "Read again",
    readHint: "The site shows the board's settings once it has read them.",
    save: "Save settings",
    saveRestarts:
      "The board restarts while saving (the screen rotation, interference avoidance, the node or Transport changed). The site reconnects to it on its own.",
    saved: "Saved. The board answered with the new settings.",
    notKept:
      "The board did not keep: {{names}}. Read the settings again and try once more; if it repeats, the firmware may be too old for it.",
    restartHint: "Changing this restarts the board.",
    needsNewerFirmware:
      "The board's firmware is older than 1.86-tema.2: these are set only in the board's menu. Update the firmware above to change them here.",
    node: {
      title: "Reticulum node",
      text: "The board can run its own Reticulum node (URNS) with a messenger, and work without a phone.",
      urns: "Node on the board (URNS)",
      transport: "Transport: pass on others' traffic",
      transportHint:
        "The board relays packets and paths for the network around it, like a Reticulum transport node.",
      name: "Name in the messenger",
      nameHint: "What other people see when the board announces itself.",
      nameNeedsUrns:
        "The name in the messenger can be changed while the node on the board is on.",
    },
    gnss: {
      title: "GNSS and time",
      text: "Satellite positioning and the clock on the board's screen.",
      enabled: "GNSS on",
      interval: "Position fix",
      intervalHint:
        "Less often saves the battery: the receiver sleeps in between.",
      continuous: "Continuous",
      hours: "every {{value}} h",
      utcOffset: "Time zone",
      utcOffsetHint:
        "The board takes the time from GNSS and shows it in this zone.",
      useComputer: "As on this computer ({{value}})",
    },
    display: {
      title: "Screen",
      brightness: "Brightness: {{value}}%",
      timeout: "Screen turns off after",
      timeoutNever: "Never",
      seconds: "{{value}} s",
      minutes: "{{value}} min",
      rotation: "Rotation",
      rotationDefault: "Board default ({{value}}°)",
      degrees: "{{value}}°",
    },
    bluetooth: {
      title: "Bluetooth",
      text: "The phone app connects to the board over Bluetooth. While a phone is connected, the board does not answer over USB.",
      enabled: "Bluetooth on",
      pair: "Start pairing",
      unpair: "Forget paired phones",
      pinIs: "Pairing started. Enter this PIN on the phone: {{pin}}",
      pinOnScreen:
        "Pairing started. The PIN is on the board's screen: enter it on the phone.",
      unpaired:
        "The board forgot its paired phones. Pair the phone again to connect.",
    },
    wifi: {
      title: "WiFi",
      text: "Over WiFi, Reticulum on a computer can use the board as an interface (TCP port 7633). There is no settings page on the board: it is set up here, over USB.",
      mode: "Mode",
      modes: {
        off: "Off",
        station: "Join a network",
        accessPoint: "Own access point",
      },
      ssid: "Network name",
      ssidOwn: "Access point name",
      ssidOwnHint: "Empty: the board's Bluetooth name.",
      password: "Password",
      passwordKept: "A password is stored. Leave empty to keep it.",
      passwordNone: "No password stored.",
      removePassword: "Remove the password (open network)",
      channel: "Channel",
      channelHint: "For the board's own access point.",
      openWarning:
        "The access point will be open: anyone nearby can connect to the board and control it. Set a password of at least 8 characters.",
    },
    radio: {
      title: "Radio",
      interference: "Interference avoidance",
      interferenceHint:
        "The board waits for the channel to be quiet before it transmits.",
    },
    lora: {
      title: "LoRa radio",
      text: "Every board and app in the network must use the same values, or they hear nothing. Saving restarts the board.",
      frequency: "Frequency, MHz",
      bandwidth: "Bandwidth",
      power: "TX power, dBm",
      save: "Save radio settings",
      standard: "Standard values",
      notStandard:
        "These are not the network's standard values: boards and apps on the standard ones will not hear this board.",
    },
    problems: {
      brightness: "Brightness must be 0-255.",
      timeout: "Pick a timeout from the list.",
      rotation: "Pick a rotation from the list.",
      wifiChannel: "The channel must be 1-14.",
      wifiSsidLong: "At most 32 bytes.",
      wifiSsidMissing: "Enter the name of the network to join.",
      wifiPasswordShort: "At least 8 characters, or leave it empty.",
      wifiPasswordLong: "At most 32 bytes.",
      frequency: "A frequency between 137 and 3000 MHz.",
      power: "From {{min}} to {{max}} dBm.",
      gnssInterval: "Pick an interval from the list.",
      utcOffset: "Pick a time zone from the list.",
      messengerNameMissing: "Enter a name.",
      messengerNameLong: "At most 140 bytes.",
      messengerNameChars: "No line breaks or control characters.",
    },
    names: {
      displayBrightness: "brightness",
      displayTimeout: "screen timeout",
      displayRotation: "rotation",
      bluetooth: "Bluetooth",
      interferenceAvoidance: "interference avoidance",
      wifiMode: "WiFi mode",
      wifiChannel: "WiFi channel",
      wifiSsid: "network name",
      wifiPasswordSet: "WiFi password",
      urns: "the node (URNS)",
      transport: "Transport",
      messengerName: "name in the messenger",
      gnss: "GNSS",
      gnssInterval: "position fix interval",
      utcOffset: "time zone",
    },
  },
  log: {
    title: "Log",
    lead: "What the site asked the board, what the board answered and what the flasher printed, with the time of each line.",
    empty:
      "Nothing here yet. Connect a board, and the site's conversation with it appears here.",
    show: "Show the log",
    hide: "Hide the log",
    label: "Log lines",
    copy: "Copy",
    copied: "Copied",
    copyFailed:
      "Could not copy: the browser did not allow it. Use Download instead.",
    download: "Download .txt",
    clear: "Clear",
    dropped:
      "… {{number}} earlier lines dropped (the log keeps the last {{max}})",
  },
  downloads: {
    title: "Downloads",
    firmwareVersion: "firmware {{version}}",
    lead: "The Ratspeak app for each device, and the firmware's source code.",
    githubNote:
      "Files download from this site. Each also has a mirror in the project's GitHub releases. Compare the SHA-256 if you want to be sure a file is intact.",
    android: {
      title: "Android",
      button: "Download APK",
      install:
        "Open the downloaded file. Android asks to allow installing apps from this source (the browser or Files app): allow it in the dialog, or under Settings → Apps → Special app access → Install unknown apps.",
      sideBySide:
        "The app is called “Tema Ratspeak” and installs beside the official Ratspeak without touching its data.",
    },
    macos: {
      title: "macOS",
      button: "Download for Mac",
      install:
        "Unzip it and move “Tema Ratspeak” to Applications. The app is not signed by Apple, so macOS blocks the first start:",
      gatekeeper: {
        step1:
          "Open the app once; macOS says it cannot be verified. Close the message.",
        step2:
          "Open System Settings → Privacy & Security, scroll down to “Tema Ratspeak was blocked” and click “Open Anyway”.",
        step3: "Confirm with your password. From then on it opens normally.",
      },
      bluetooth:
        "Allow Bluetooth access when asked: without it the app cannot reach a board.",
      appleSilicon: "Built for Macs with Apple silicon (M1 or newer).",
    },
    ios: {
      title: "iPhone",
      status: "Coming via TestFlight",
      text: "Apple does not allow installing an iPhone app from a website for anyone but the developer's own devices. Handing it out needs a paid Apple Developer Program membership (TestFlight or ad hoc), or, in the EU only, an alternative app marketplace. A TestFlight beta is planned; until then the iPhone app is not available here.",
    },
    missing: "Not part of this release.",
    firmware: {
      title: "Firmware source code",
      text: "The board firmware is free software under the GNU GPL v3, based on RNode firmware and URNS. This is the complete source of exactly the build offered on the Flash page.",
      button: "Download source",
      commit: "Commit {{commit}}",
    },
    license: {
      title: "License",
      text: "Ratspeak is distributed under the Reticulum License. It allows free use, copying and changes, but forbids using the software in systems meant to harm people, and in creating AI or machine-learning training data. Its copyright and license notice must accompany every copy.",
      button: "Read the license",
    },
  },
  help: {
    title: "Help",
    lead: "Answers to common questions about flashing and using the boards.",
    faq: {
      browsers: {
        q: "Which browsers can flash a board?",
        a: "Chrome, Edge and other Chromium browsers on Windows, macOS or Linux, over HTTPS. Firefox and Safari have no Web Serial, and phones cannot flash boards from the browser.",
      },
      modes: {
        q: "Update or fresh install?",
        a: "Update for a board that already runs this firmware: it keeps settings, Bluetooth pairings, the node identity and messages. Fresh install for a new board, a board that ran other firmware (Meshtastic, stock RNode) or one that misbehaves: it erases everything first.",
      },
      bootMode: {
        q: "The flasher cannot connect to the board",
        a: "Use a data cable, close other programs that use the port, then put the board into download mode: hold BOOT, press and release RST, release BOOT, and try again. After many restarts in a row the board's USB can stop answering: unplug and replug it.",
      },
      silent: {
        q: "The board does not answer after flashing",
        a: "While the Ratspeak app is connected to the board over Bluetooth, the board ignores USB. Disconnect the app or turn Bluetooth off on the phone, then use “Store firmware hash” on the Flash page.",
      },
      hash: {
        q: "What is the firmware hash?",
        a: "At every start the firmware checks itself against a hash stored on the board. Without the right hash the board runs no radio and the app keeps reconnecting about every 20 seconds. The flasher stores it automatically; “Store firmware hash” repairs it.",
      },
      deviceInfo: {
        q: "Why “without rnodeconf's signature”?",
        a: "A fresh board needs a device-info block (product, model, checksum). The command-line tools also sign it with a private key kept on the flashing computer; a key like that cannot be put into a public web page. The firmware's start-up checks do not need the signature, so the site writes the block unsigned. The only visible difference: rnodeconf reports the device as unverified, and the display shows the plain logo.",
      },
      radio: {
        q: "Which radio settings does the network use?",
        a: "868.825 MHz, 125 kHz bandwidth, spreading factor 7, coding rate 4/7, 14 dBm (25 mW). The firmware and the app start with these; every board and app must use the same ones.",
      },
      legal: {
        q: "Is this legal to use?",
        a: "In the EU the 868.7–869.2 MHz band allows 25 mW and 0.1 % of the time on air, that is 3.6 seconds an hour. Rules differ between countries: check yours. The node announces itself every 20 minutes to stay within the limit, and text messages fit easily; voice messages and Radio calls stay on air much longer and can go over it.",
      },
      pairing: {
        q: "How do I pair the app with the board?",
        a: "In Ratspeak: Interfaces → add an RNode → pick the board (“RNode XXXX”) → type the six-digit code the board shows. A board serves one app at a time.",
      },
      settings: {
        q: "How do I change the board's settings without its button?",
        a: "On the Flash page: connect the board (step 1), then under “Board settings” press “Read settings”, change what you need and save. The screen, Bluetooth (including pairing), WiFi, interference avoidance and the radio are there. URNS, Transport, the messenger name, GNSS and the time zone are still only in the board's menu: the site cannot change them yet.",
      },
      wifi: {
        q: "Can I set the board up over its WiFi?",
        a: "No: the board has no settings page. Its WiFi only lets Reticulum on a computer use the board as an interface (TCP port 7633), and a browser cannot reach that from this site. Set up WiFi under “Board settings” over USB; an access point should get a password, or anyone nearby can control the board.",
      },
      privacy: {
        q: "Does this site send anything from my computer?",
        a: "No. The firmware files come from this site and are checked against their SHA-256; flashing happens between your browser and the board. The site has no accounts, analytics or server-side code.",
      },
    },
  },
  notFound: {
    title: "Page not found",
    text: "There is nothing at this address.",
    home: "Go to the home page",
  },
} as const;
