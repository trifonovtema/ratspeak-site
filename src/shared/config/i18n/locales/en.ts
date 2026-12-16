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
      network: "Join the network",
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
      network:
        "Join the network with one code: my server and an inbox for your messages.",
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
      settingsRefused:
        "The board refused one of the settings and saved none of them. Read the settings again and retry; the details below name the refused setting and why.",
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
    lead: "What the board's own menu sets, without pressing its button: the screen, Bluetooth, WiFi, the radio, the Reticulum node, the messenger, stamps, GNSS and the clock. Read the settings from the board, change what you need and save. Disconnect the Ratspeak app from the board first.",
    read: "Read settings",
    readAgain: "Read again",
    readHint: "The site shows the board's settings once it has read them.",
    save: "Save settings",
    saveRestarts:
      "The board restarts while saving (the screen rotation, interference avoidance or a node setting the board reads at start changed). The site reconnects to it on its own.",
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
        "The name in the messenger and the preset messages can be changed while the node on the board is on.",
      probe: "Answer reachability probes",
      probeHint:
        "Other nodes can check whether packets reach the board (rnprobe). Works only with Transport.",
      linkMtu: "Find the packet size for links",
      linkMtuHint:
        "Links agree on the largest packet the path carries (link MTU discovery).",
      remoteManagement: "Remote management",
      remoteManagementHint:
        "Allowed nodes can query this node's status over the network (rnstatus -R).",
      discoverable: "Announce the radio for discovery",
      discoverableHint:
        "Now and then the board tells the network its LoRa radio's parameters, so other nodes can find it (rnstatus -d).",
      needsUrns:
        "Announcing the radio for discovery can be changed while the node on the board is running.",
      pinOn: "PIN protection is on.",
      pinOff: "PIN protection is off.",
      pinOnBoard:
        "It is turned on and off only on the board itself (Messenger → PIN Protection): a PIN should not pass through a browser.",
    },
    messenger: {
      title: "Messenger",
      text: "The messenger on the board itself: how it announces itself and delivers messages. Applied at once.",
      announceAtStart: "Announce at start",
      announceInterval: "Announce",
      announceIntervalHint:
        "An announce tells others the board's name and address.",
      off: "Off",
      everyMinutes: "every {{value}} min",
      everyHours: "every {{value}} h",
      everyDay: "every day",
      retries: "Delivery retries",
      noRetries: "No retries",
      retryDelay: "Pause between retries, s",
      propagateOnFail: "If not delivered, send through a propagation node",
      propagateOnFailHint:
        "The message goes to a propagation node, and the recipient picks it up there. The node itself is chosen in the board's menu (Bookmarks).",
      syncInterval: "Fetch messages from the propagation node",
      syncLimit: "Messages per fetch",
      syncLimitHint: "0: no limit.",
      stampCost: "Stamp for incoming messages",
      stampCostHint:
        "How much work a sender spends on each message to this board: it keeps spam away. 0: none needed.",
      presets: "Preset messages",
      presetsHint:
        "One per line, up to 5, each at most 31 bytes. They are picked on the board when writing a message.",
    },
    stamps: {
      title: "Network stamps",
      text: "The proof of work Reticulum uses to protect the network from floods (the [stamps] section). Applied at once.",
      enforce: "Require stamps",
      enforceHint:
        "The board drops announces and path requests without a good enough stamp.",
      destinations: "Stamp own announces",
      destinationsHint:
        "Then nodes that require stamps accept the board's announces too.",
      pathRequests: "Stamp own path requests",
      pathRequestsHint: "The same for path requests.",
      autoMine: "Compute stamps automatically",
      autoMineHint:
        "The board computes the stamp for a new address itself. That is up to an hour of full CPU load per address.",
      stampDestinationValue: "Own announce stamp",
      stampDestinationCost: "Required of others' announces",
      stampPathRequestValue: "Own path request stamp",
      stampPathRequestCost: "Required of others' path requests",
      stampLinkRequestCost: "Required of link requests",
      costsHint:
        "From 0 to 40 in steps of 0.05. The higher, the longer a stamp takes to compute.",
    },
    actions: {
      syncNtpDone: "The clock is set from NTP.",
      syncGnssDone: "The clock is set from the satellites.",
      clearRadioDone:
        "The radio settings are cleared and the radio is stopped. Set them again and save.",
      noAnswer: "The board did not answer.",
      unsupported: "The board's firmware cannot do this.",
      failed: "That did not work (code {{code}}).",
      errors: {
        noClock: "The board has no clock that can be set.",
        noNetwork:
          "No network: connect the board to WiFi with internet access.",
        timeout:
          "The time server did not answer. Check the internet access, the gateway and DNS.",
        clockWrite: "The time could not be written to the clock.",
        gnssOff: "GNSS is off.",
        noFix:
          "No satellites found yet: take the board outside under open sky and wait.",
      },
    },
    status: {
      title: "Board status",
      text: "What the board's menu only shows, as of the last read.",
      refresh: "Refresh",
      uptime: "Up for",
      daysAnd: "{{days}} d {{clock}}",
      clock: "Board clock",
      clockUnset: "not set",
      battery: "Battery",
      temperature: "Temperature",
      celsius: "{{value}} °C",
      heap: "Free memory",
      psram: "Free PSRAM",
      megabytes: "{{value}} MB",
      kilobytes: "{{value}} KB",
      gnss: "GNSS",
      fix: "position found, satellites: {{count}}",
      noFix: "no position, satellites: {{count}}",
      position: "Position",
      meters: "{{value}} m",
      paths: "Paths in the table",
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
      ntpAtBoot: "Set the clock from NTP at start",
      ntpAtBootHint: "Needs WiFi with internet access.",
      setClock: "Set the clock now",
      syncNtp: "From NTP",
      syncGnss: "From the satellites",
      setClockHint:
        "NTP needs WiFi with internet access, the satellites need a position fix.",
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
      autoStart: "Start Bluetooth with the board",
      autoStartHint:
        "Bluetooth comes on by itself a few seconds after the board starts. Takes effect from the next start.",
      legacy: "Legacy pairing",
      legacyHint:
        "For phones and computers with Bluetooth older than 4.2, without LE Secure Connections. Less secure.",
      justWorks: "Pairing without a PIN (Just Works)",
      justWorksHint:
        "For devices that cannot enter a PIN. While pairing, anyone nearby can connect.",
      battery: "Report the battery level",
      batteryHint:
        "The phone sees the board's charge through the standard Bluetooth Battery Service.",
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
      static: "Static address",
      staticHint:
        "Empty: the board gets an address over DHCP. Both the address and the netmask are needed; the gateway and DNS let it leave the network, for NTP for example.",
      wifiIp: "IP address",
      wifiNetmask: "Netmask",
      wifiGateway: "Gateway",
      wifiDns: "DNS server",
      dhcp: "DHCP",
      clearStatic: "Back to DHCP",
    },
    radio: {
      title: "Radio",
      interference: "Interference avoidance",
      interferenceHint:
        "The board waits for the channel to be quiet before it transmits.",
      autoStart: "Start the radio with the board",
      autoStartHint:
        "The board joins the LoRa network with the stored settings right away. Takes effect from the next start.",
      wardrive: "Wardrive responder",
      wardriveHint:
        "The board answers wardrive probe packets, which measure the network's coverage on a drive.",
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
      clear: "Clear the radio settings",
      clearConfirm:
        "The radio stops, and the stored frequency, bandwidth, SF, CR and power are erased, like Clear Settings in the board's menu. Clear them?",
      clearYes: "Clear",
      clearNo: "Cancel",
    },
    moreLabel: "More",
    more: {
      displayBrightness:
        "The brightness of the board's screen, 0 to 100%. It is an OLED screen: the brighter it is, the more power it draws and the faster pixels that stay lit burn in.\n\nExample: 30–50% is enough indoors; in sunlight you need 100%.\n\nTip: on battery, or on a board that serves as a repeater, lower the brightness and let the screen turn off.",
      displayTimeout:
        'How long without a button press before the screen turns off. The board keeps working: it receives and relays packets, and the messenger receives messages. A button press turns the screen back on.\n\nExample: 30 s – 1 min for a board you carry. "Never" only for a board on mains power whose screen should stay visible.\n\nTip: a dark screen saves battery and keeps the OLED from burning in.',
      displayRotation:
        "Which way the picture faces: 0° is landscape, 90° and 270° are portrait, 180° is upside down. Useful when the board sits sideways or upside down in its case.\n\nExample: the board stands upright with the USB port at the bottom: try 90° or 270°.\n\nThe board applies the rotation at startup, so it restarts after you save.",
      bluetooth:
        "Bluetooth LE lets the Ratspeak app on a phone or a computer work through the board: the app hands the board packets, the board sends them over the radio and passes back what it receives.\n\nWhile an app is connected over Bluetooth, the board does not answer on USB. Disconnect the app so the site can set the board up.\n\nTip: if the board works on its own (a repeater, the board's own messenger) and no phone connects to it, you can turn Bluetooth off: the battery lasts longer and nobody tries to connect.",
      btAutoStart:
        "The board turns Bluetooth on by itself about 10 seconds after it starts. When this is off, Bluetooth has to be turned on by hand after every start: in the board's menu or on this page.\n\nExample: a phone connects to the board every day: turn this on, and after a restart or a flat battery everything comes back by itself.\n\nTakes effect from the board's next start.",
      btLegacyPairing:
        "The old way of pairing over Bluetooth LE (LE Legacy Pairing), for devices with Bluetooth 4.0–4.1 that cannot do LE Secure Connections. Its key can be cracked by someone nearby who recorded the radio traffic while you paired.\n\nExample: an old phone or laptop with Bluetooth 4.0 cannot pair with the board at all.\n\nTip: keep it off, and turn it on only for a device that cannot pair otherwise. A change restarts the board's Bluetooth, so a connected app drops off for a moment.",
      btJustWorks:
        "Pairing without a PIN, for devices with no screen or keyboard. There is no protection against impersonation: while the board waits to pair, any device nearby can connect, and an attacker can sit in the middle.\n\nExample: a device that shows no field for a PIN when pairing.\n\nTip: keep it off. A change restarts the board's Bluetooth, so a connected app drops off for a moment.",
      btBatteryService:
        "The board reports its battery level through the standard Bluetooth Battery Service. A phone or a computer shows it next to the device if the system supports it, for example in the Bluetooth settings.\n\nTip: turn it on if the board runs on a battery. A change restarts the board's Bluetooth, so a connected app drops off for a moment.",
      wifiMode:
        '"Off": WiFi does not run and uses no power. "Join a network": the board joins your WiFi network like any other device. "Own access point": the board creates its own network that you connect to directly; the board\'s address there is 10.0.0.1.\n\nIn both modes the board listens on TCP port 7633: through it, Reticulum on a computer uses the board as an RNode radio interface without a cable. When it joins a network with internet access, the board can also set its clock over NTP.\n\nExample: the board is on the roof and the computer is indoors: "Join a network". Out in the field with no router: "Own access point".\n\nTip: if you do not need WiFi, turn it off and the battery lasts longer.',
      wifiSsid:
        "When joining: the name (SSID) of the network the board joins; upper and lower case matter. As an access point: the name of the network the board creates; left empty, it is the board's Bluetooth name.\n\nUp to 32 bytes. The board uses 2.4 GHz only: it does not see a 5 GHz network.\n\nExample: HomeWiFi or Cabin_2G.",
      wifiPassword:
        "The network's password, 8 to 32 bytes. The site cannot read a saved password back from the board, only whether one is set. Leave the field empty to keep the password as it is.\n\nAlways set one for the board's own access point: without it, anyone nearby can join and drive the board's radio through port 7633.\n\nTip: a long phrase is stronger than a short word, for example \"ginger-cat-eats-cheese-42\".",
      wifiChannel:
        "The 2.4 GHz WiFi channel of the board's own access point. When the board joins a network the router picks the channel and this field is not used.\n\nChannels 1, 6 and 11 do not overlap; pick the one with the fewest neighbouring networks. Channels 12–13 are allowed in Europe but not in the US, and some devices do not see them.\n\nExample: your router at home is on channel 6: give the board 1 or 11.",
      wifiStatic:
        "Normally the board gets its address from the router over DHCP, and it can change. A static address is for connecting to the board by IP: the address in the computer's Reticulum config has to stay the same.\n\nIP address: the board's address on the network. Netmask: the size of the network. Gateway: the router the board reaches the internet through. DNS: the server that turns names into addresses, needed for NTP, for example.\n\nExample for a typical home network: IP 192.168.1.50, netmask 255.255.255.0, gateway 192.168.1.1, DNS 192.168.1.1 or 1.1.1.1.\n\nTip: choose an address outside the range the router hands out, or another device may get it. Simpler and safer: reserve an address for the board in the router's own settings and leave DHCP here (all fields empty).",
      interferenceAvoidance:
        "Before it transmits, the board listens and waits for the channel to be clear. Its packets then collide less with others, so fewer transmissions are lost on both sides.\n\nTip: keep it on. Turn it off only if a constant source of interference on this frequency keeps the board from transmitting at all; even then, moving the whole network to another frequency is better.\n\nThe board reads this at startup, so a change restarts it.",
      radioAutoStart:
        "At startup the board turns its radio on with the saved LoRa settings and joins the network without waiting for an app. Without it the radio starts only once an app or a computer connects and sends the settings.\n\nTip: turn it on for a repeater and for the board's own messenger. Off makes sense only when the board is just a radio for an app.\n\nTakes effect from the board's next start.",
      wardrive:
        "The board answers wardrive probe packets: it reports how strongly (RSSI) and how cleanly (SNR) it heard the probe, and its own power. Someone driving around with a coverage map sees where this board hears them. The replies take airtime too.\n\nExample: you put the board on the roof and want to know which streets it reaches.\n\nTip: turn it on for a fixed board while you measure coverage. If your network does not do wardriving, turn it off to save airtime.",
      frequency:
        "The radio frequency in megahertz. It must be the same on every board and app in the network, or they do not hear each other. This network's standard is 868.825 MHz.\n\nIt must suit the antenna and the band allowed where you are. In Europe, for example, 868.7–869.2 MHz allows 25 mW and at most 0.1% of the time on air (3.6 s an hour), and 869.4–869.65 MHz allows 500 mW and 10%. In the US the band is 902–928 MHz. Check the rules where you are.\n\nTip: change the frequency across the whole network at once, apps included, not on one board.",
      bandwidth:
        "The width of the LoRa channel. Wider means faster and shorter packets on air but less range: each doubling doubles the speed and costs about 3 dB of sensitivity.\n\nExample at SF7 and CR 4/7: 62.5 kHz gives about 2 kbit/s, 125 kHz about 3.9 kbit/s, 250 kHz about 7.8 kbit/s. Very narrow bands need a precise crystal, or boards drift apart in frequency.\n\nTip: 125 kHz is the network's standard. It must be the same everywhere.",
      spreadingFactor:
        "The spreading factor (SF), 5 to 12. Each step up roughly doubles a packet's time on air and halves the speed, but adds about 2.5 dB of sensitivity, so the range grows.\n\nExample at 125 kHz and CR 4/7: SF7 gives about 3.9 kbit/s and an announce lasts about 0.5 s; SF9 about 1.3 kbit/s; SF12 about 0.2 kbit/s, and the same announce takes about 9 s. At high SF voice messages get very slow, and the network soon hits the airtime limit.\n\nTip: SF7 is this network's standard. It must be the same everywhere.",
      codingRate:
        "How many extra bits LoRa adds to correct errors: 4/5 adds the fewest (faster), 4/8 the most (sturdier against interference). At 4/8 a packet is 1.6 times longer than at 4/5.\n\nExample at SF7 and 125 kHz: 4/5 gives about 5.5 kbit/s, 4/7 about 3.9 kbit/s, 4/8 about 3.4 kbit/s.\n\nTip: 4/7 is this network's standard; keep it the same everywhere.",
      txPower:
        "The transmit power in dBm, 0 to 28 (the Heltec V4 has an amplifier). +3 dB doubles the power; +6 dB roughly doubles the range over open ground.\n\nExample: 14 dBm is 25 mW, 17 dBm 50 mW, 20 dBm 100 mW, 27 dBm 500 mW. In Europe, 868.7–869.2 MHz allows 25 mW (14 dBm) including the antenna's gain.\n\nTip: the network's standard is 14 dBm. More power drains the battery faster and heats the board. Boards in a network do not need the same power.",
      urns: "URNS is a Reticulum node right on the board, with its own path table and messenger. With it the board works on its own, without a phone or a computer: it receives and relays packets and keeps and sends messages.\n\nOff, the board is a plain RNode: a radio that an app or Reticulum on a computer drives. The node, messenger and stamp settings are then not available.\n\nExample: both a board on a roof serving as a repeater and a board in your pocket serving as a standalone messenger need URNS.\n\nThe board reads this at startup, so a change restarts it.",
      transport:
        "A Reticulum transport node relays other nodes' announces, path requests and packets, linking up nodes that cannot hear each other directly. Without Transport the board serves only itself.\n\nExample: two boards at opposite ends of a village cannot hear each other, but a board on the water tower hears both: that one needs Transport.\n\nTip: this network's firmware turns Transport on at the first start after flashing. Be sure to keep it on for fixed boards placed high and not running on a battery. Turning Transport off also turns off answering probes. The board reads this at startup, so a change restarts it.",
      probeDestination:
        "The board answers probe packets: on a computer with Reticulum, rnprobe shows whether a packet reaches the board, through how many nodes, and how long the answer takes.\n\nIt works only together with Transport: without Transport such a node crashes, so the board and the site do not let you turn it on. The answers take a little airtime.\n\nTip: turn it on while you test the link to the board; otherwise it can be off. The board reads this at startup, so a change restarts it.",
      linkMtuDiscovery:
        "When a link is set up, Reticulum finds out how large a packet the whole path carries and uses the largest. That speeds up files and voice messages over fast hops such as WiFi or TCP. Over LoRa a packet is limited to 500 bytes anyway, so there it changes little.\n\nTip: keep it on. Turn it off only if links to some older nodes fail to come up. The board reads this at startup, so a change restarts it.",
      remoteManagement:
        "Lets the node be managed remotely over Reticulum: its status (/status, like rnstatus -R), paths (/path, like rnpath -R) and settings (/provision). The board answers only nodes on its allow-list. That list is empty by default and can be filled only over USB, so while it is empty this exposes nothing to anyone.\n\nTip: if you do not manage the board remotely, turn it off: the node then has fewer ways in. The board reads this at startup, so a change restarts it.",
      discoverable:
        "The board announces its radio interface to the network: its type and radio parameters (frequency, bandwidth, SF and CR). Nodes looking for interfaces find it and can connect with the same parameters. The first such announce goes out about a minute and a half after startup, then every 6 hours; before each one the board spends up to 3 minutes computing a stamp.\n\nExample: a public repeater that newcomers should find on their own.\n\nTip: in a private network turn it off so outsiders do not learn your radio's parameters.",
      pinProtection:
        "Encrypts the messenger's identity key on the board with a PIN or a passphrase. At every start the board asks for the PIN on its screen and does not start the node or the messenger until it is entered.\n\nExample: a board you carry and might lose: without the PIN, its key, and with it your address on the network, is not easy to get out of its memory.\n\nTip: do not turn it on for a repeater that runs unattended: after a restart or a power cut it does not come back until someone enters the PIN on site.",
      messengerName:
        'The name others see for the board in the messenger: they get it in the board\'s announce and see it in their contacts. Up to 140 bytes: a Latin letter takes 1 byte, a Cyrillic one 2, an emoji 4.\n\nExample: "North repeater", "Sam\'s radio", "Cabin base".\n\nTip: a short name goes out faster and fits on screens. Do not put anything in it you would not show everyone around: anyone in range hears the announce.',
      announceAtStart:
        "Soon after it starts, the board announces itself once. Others learn its name and address right away and can write to it without waiting for the next announce.\n\nTip: keep it on. Turn it off if the board restarts often (on a poor power supply, say) and floods the air with announces.",
      announceInterval:
        "How often the board repeats its announce. From it, other nodes learn the board's name, address and the path to it. When a path goes stale, messages do not get through until a new announce arrives or someone asks for the path.\n\nOne announce at SF7 takes about 0.5 s of airtime. In Europe, 868.7–869.2 MHz allows 3.6 s an hour, and announcing every 20 minutes already uses 1.5 s of it.\n\nExample: every 20 minutes for a board you carry; every 1–3 hours for a fixed one; \"Off\": the board does not announce itself and is found by path requests.\n\nTip: the network's standard is every 20 minutes.",
      messageRetries:
        "How many more times the board tries to deliver a message directly when the recipient has not confirmed it. After the last failed try, the message is marked as not delivered, or goes through a propagation node if that is turned on below.\n\nExample: 3 retries 10 s apart: up to 4 tries in about 30 s.\n\nTip: 3–5. More retries get a message through a poor link more often, but waste more airtime when the recipient is not around.",
      messageRetryDelay:
        "How many seconds the board waits for a confirmation before it tries again. A LoRa packet and its answer take seconds, longer still through a chain of repeaters.\n\nTip: 10–20 s for LoRa (the standard is 10 s). Too short, and a retry goes out while the confirmation is still on its way, so the message is sent twice. Not used without retries.",
      propagateOnFail:
        "When direct delivery fails and the retries run out, the board sends the message to a propagation node. It keeps messages until the recipient collects them; the recipient sees the message at their next sync with that node.\n\nIt works only once an active propagation node is chosen on the board: board menu → Bookmarks → the node → Set Active. Without one this does nothing.\n\nExample: your contact switched their phone off for the night and picked up your messages from the node in the morning.\n\nTip: turn it on if your network has a propagation node.",
      syncInterval:
        'How often the board asks the active propagation node for messages waiting for it, and collects them. This is for messages sent to you while the board was out of range.\n\nEach sync is a request and an answer over the radio, even when nothing is waiting.\n\nExample: every hour for a board often out of range; "Off" if there is no propagation node or the board is always in range.\n\nTip: with no active node chosen (Bookmarks → Set Active), leave it off.',
      syncLimit:
        "How many messages the board collects from the propagation node per sync; the rest come next time. 0 collects them all at once.\n\nOver LoRa a long download holds the air for a long time and gets in everyone's way. Eight 200-byte messages, for example, take several seconds of airtime at SF7.\n\nTip: 5–10 for LoRa.",
      requiredStampCost:
        "How much work a sender must do for the board to accept their message (an LXMF stamp). The board puts this number in its announce, and programs that support stamps compute one of that cost by themselves. Each step doubles the work: on average it takes 2 to the power of the cost tries, so about 256 at 8, about 65 thousand at 16 and about a million at 20.\n\nExample: at 8 a phone computes the stamp instantly, while mass spam becomes expensive. At 20 and above, weak devices such as other boards may take minutes.\n\nTip: 0 (none) in your own small network; 8–12 if spam shows up. Programs without stamp support cannot write to the board when this is above 0.",
      presets:
        "Short ready-made messages you pick on the board itself when writing, instead of typing. One per line, up to 5, each up to 31 bytes: a Latin letter takes 1 byte, a Cyrillic one 2.\n\nExample:\nOn my way\nAll good\nCall me\nWaiting here\nSOS\n\nTip: put the ones you need most first; they are quicker to pick.",
      gnss: "The satellite positioning receiver (GNSS). It gives coordinates for the status card and the exact time for the board's clock. A running receiver noticeably drains the battery.\n\nThe first position fix under open sky takes from 30 seconds to a few minutes; indoors the satellites are often not found at all.\n\nTip: turn it on if you need coordinates or a clock without the internet. For a board kept indoors, turn it off.",
      gnssInterval:
        'How often the receiver takes a position fix. Between fixes it sleeps; woken soon after the last fix, it usually finds the satellites within seconds.\n\nExample: "Continuous" for a moving board when the exact position matters; every 5–15 minutes for a walk; every hour for a fixed board that only needs the time.\n\nTip: the less often, the longer the battery lasts.',
      utcOffset:
        "The time zone of the clock on the board's screen. The clock itself runs on UTC (set from the satellites or NTP); the zone only shifts the time shown. The board knows nothing of daylight saving time: change the zone by hand.\n\nExample: London is UTC+00:00 in winter and UTC+01:00 in summer, Moscow UTC+03:00, New York UTC-05:00 in winter.\n\nTip: the \"Same as this computer\" button fills in the computer's zone.",
      ntpAtBoot:
        'At startup the board sets its clock from a time server (NTP) over WiFi. It needs the "Join a network" mode and a network with internet access; with a static address, the right gateway and DNS too.\n\nTip: turn it on if the board has WiFi with internet access but no GNSS. With WiFi off this does nothing.',
      setClock:
        'Set the board\'s clock right now, without waiting for a restart. "From NTP" goes over WiFi with internet access and waits up to 5 seconds for the server. "From satellites" uses GNSS time and needs a position fix.\n\nThe right time matters for message timestamps and for the clock on the screen.\n\nIf it fails, the site says why: no network, the server did not answer, GNSS is off, or no satellites found yet.',
      stampEnforce:
        'A stamp is proof of work: getting one takes on average 2 to the power of its cost hash computations, while checking it is instant. This is how Reticulum, from version 1.6, protects the network from floods of announces and path requests.\n\nWith this on, the board drops announces with no stamp or one weaker than "Required of others\' announces", and ignores path requests with no stamp. Nodes on Reticulum older than 1.6 and programs without stamp support are not seen through such a board.\n\nTip: turn it on if every device in your network supports stamps (Ratspeak does). If some nodes vanish, turn it off and check again.',
      stampDestinations:
        "The board computes a stamp for its addresses and attaches it to its announces, so nodes that require stamps let them through as well. Each address's stamp is computed once and kept on the board.\n\nTip: keep it on, or the board is not seen through nodes that require stamps.",
      stampPathRequests:
        'The board attaches a stamp to its path requests, sent when it looks for the way to an address. "Own path request stamp" sets the cost; each request gets a fresh stamp, which takes the board a couple of seconds.\n\nTip: keep it on, or nodes that require stamps do not answer its requests.',
      stampAutoMine:
        "When the board gets a new address (at the node's first start, for example), it starts computing that address's announce stamp by itself. At cost 25 that is about 33 million hashes on average: up to an hour of full processor load. The stamp is then kept and never needs computing again.\n\nOff, no stamp is computed by itself, and until there is one, nodes that require stamps do not accept the board's announces. You can compute it by hand in the board's menu (Mine now).\n\nTip: keep it on.",
      stampDestinationValue:
        "The cost of the stamp the board computes for its own announces. For its announces to pass through a node, this must be at least what that node requires of others' announces.\n\nEach step doubles the work: at 25, about 33 million hashes (up to an hour on the board); at 23.5, roughly three times faster.\n\nTip: 25 is Reticulum's default. Keep it unless your network agreed on another.",
      stampDestinationCost:
        "The lowest stamp cost the board accepts in others' announces while stamps are required. Set it above other nodes' \"own announce stamp\" and the board stops seeing them.\n\nTip: 23.5 is Reticulum's default: 1.5 below the standard own stamp (25), so small differences do not get in the way.",
      stampPathRequestValue:
        "The cost of the stamp the board attaches to its path requests. It must be at least what the network's nodes require. At 15.8 that is about 57 thousand hashes, a couple of seconds on the board.\n\nTip: 15.8 is Reticulum's default.",
      stampPathRequestCost:
        "The lowest stamp cost the board accepts in others' path requests; weaker ones are dropped while stamps are required.\n\nTip: 15.8 is Reticulum's default. Do not set it above other nodes' \"own path request stamp\".",
      stampLinkRequestCost:
        "The stamp the board requires in requests for a link to its own addresses, such as its messenger. The board puts this number in its announce, and the sender computes the stamp before linking. At 12.5 that is about 6 thousand hashes, a fraction of a second even on the board.\n\nTip: 12.5 is Reticulum's default; 0 requires none.",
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
      wifiIp: "An address like 192.168.1.20.",
      wifiNetmask: "A netmask like 255.255.255.0.",
      wifiGateway: "An address like 192.168.1.1.",
      wifiDns: "An address like 1.1.1.1.",
      wifiStaticPair:
        "Fill in both the IP address and the netmask, or leave both empty.",
      probeNeedsTransport: "Reachability probes work only with Transport.",
      messageRetries: "Pick a number from the list.",
      messageRetryDelay: "From 1 to 60 seconds.",
      announceInterval: "Pick one from the list.",
      syncInterval: "Pick one from the list.",
      syncLimit: "From 0 to 254.",
      requiredStampCost: "From 0 to 32 in steps of 0.05.",
      stampDestinationValue: "From 0 to 40 in steps of 0.05.",
      stampDestinationCost: "From 0 to 40 in steps of 0.05.",
      stampPathRequestValue: "From 0 to 40 in steps of 0.05.",
      stampPathRequestCost: "From 0 to 40 in steps of 0.05.",
      stampLinkRequestCost: "From 0 to 40 in steps of 0.05.",
      presetsTooMany: "At most 5 messages.",
      presetsLong: "Each at most 31 bytes.",
      presetsChars: "No control characters.",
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
      wifiIp: "IP address",
      wifiNetmask: "netmask",
      wifiGateway: "gateway",
      wifiDns: "DNS server",
      linkMtuDiscovery: "link MTU discovery",
      remoteManagement: "remote management",
      probeDestination: "reachability probes",
      discoverable: "radio discovery announces",
      pinProtection: "PIN protection",
      stampAutoMine: "automatic stamps",
      stampEnforce: "stamp requirement",
      stampDestinations: "announce stamps",
      stampPathRequests: "path request stamps",
      stampDestinationValue: "own announce stamp",
      stampDestinationCost: "announce requirement",
      stampPathRequestValue: "own path request stamp",
      stampPathRequestCost: "path request requirement",
      stampLinkRequestCost: "link request requirement",
      messageRetries: "delivery retries",
      messageRetryDelay: "pause between retries",
      announceAtStart: "announce at start",
      announceInterval: "announce interval",
      propagateOnFail: "propagation fallback",
      syncInterval: "fetch interval",
      syncLimit: "fetch limit",
      requiredStampCost: "incoming message stamp",
      presets: "preset messages",
      ntpAtBoot: "NTP at start",
      btLegacyPairing: "legacy pairing",
      btJustWorks: "pairing without a PIN",
      btAutoStart: "Bluetooth at start",
      btBatteryService: "battery level over Bluetooth",
      radioAutoStart: "radio at start",
      wardrive: "wardrive responder",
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
    afterInstall: "Installed? Join the network with one setup code.",
    afterInstallLink: "Join the network",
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
  network: {
    title: "Join the network",
    lead: "One code sets Ratspeak up for our network: my server, a mailbox that holds your messages and two handy options. Apply it to see me and the others in the network and write to them, even without a radio board.",
    code: {
      title: "Setup code",
      text: "On a phone with Ratspeak, tap Open in Ratspeak. At a computer, scan the QR with Ratspeak on your phone.",
      qrAlt: "Ratspeak setup QR code",
      open: "Open in Ratspeak",
      copy: "Copy link",
      copied: "Link copied",
      copyFailed:
        "Couldn’t copy. Open “Everything in this code” below and copy the link from there.",
      save: "Save QR",
    },
    contents: {
      title: "What the code holds",
      lead: "This and nothing else: Ratspeak shows you the same list before it changes anything.",
      server: "Server “{{name}}”",
      serverUnnamed: "Server",
      serverText:
        "Ratspeak reaches the Reticulum network through it over the internet, so you see the others in the network and can write to them without a radio board.",
      privateNetwork:
        "It is a private network with a password; Ratspeak shows the password before applying.",
      inbox: "Offline Inbox “{{name}}”",
      inboxUnnamed: "Offline Inbox",
      inboxAuto: "Offline Inbox chosen automatically",
      inboxText:
        "This node holds messages for you while you are offline and hands them over when you are back. They are encrypted: the node can’t read them.",
      keepTryingOn: "Keep trying to send: on",
      keepTryingOff: "Keep trying to send: off",
      keepTryingText:
        "A message that didn’t go through is retried for up to 24 hours.",
      mapOn: "Map page: on",
      mapOff: "Map page: off",
      mapText:
        "Shows people who share their location with you. Your own location is sent only if you turn sharing on yourself.",
      privacy:
        "The code holds no keys, passwords or messages: only a server address, a node address and two switches. The server sees when your device is online and its IP address, not what you write: messages are encrypted from sender to recipient. Apply codes only from people you trust.",
      raw: "Everything in this code",
      rawText: "The link is the settings above as JSON, in base64:",
    },
    apply: {
      title: "How to apply it",
      install: "Install Ratspeak on an Android phone or a Mac.",
      open: "Open the code in Ratspeak, whichever way suits you:",
      openLink: "on a phone, with Open in Ratspeak on this page;",
      openScan:
        "in Ratspeak, go to Settings → Network → Set up from a code and scan the QR on this page from another screen;",
      openFile:
        "on the same screen you can also choose the saved QR picture or paste the copied link.",
      review:
        "Ratspeak opens “Settings from a code” with the list; what you already have is marked “Already set”. Untick anything you don’t want and tap Apply.",
      done: "Done: Ratspeak connects to the server. You can change it all later: servers on the Network page, the Offline Inbox in Settings → Offline Inbox, Keep trying to send in Settings → General.",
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
