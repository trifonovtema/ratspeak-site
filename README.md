# firmware

Every firmware release of the Ratspeak LoRa site's web flasher: the
record the site's server copy is made from.

- `<tag>/` one release: bootloader.bin, partitions.bin, boot_app0.bin,
  firmware.bin and manifest.json (sizes, SHA-256, flash offsets; the
  downloads it names live on the site under /files/<tag>/ and as GitHub
  Release assets).
- `latest.json` the newest release, as the site serves it at
  /firmware/latest.json.

Written by `scripts/release.sh` on main. Never merge this branch.
