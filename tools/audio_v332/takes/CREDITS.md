# Firearm recordings (CC0)

Every `*_near_*.mp3` and `*_mid_*.mp3` file in this folder is a single take from **The Free Firearm Sound Library**,
created and recorded by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney, and dedicated to the public domain
under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) ("Our team holds CC0 NO RIGHTS RESERVED for this
library." — https://opengameart.org/content/the-free-firearm-sound-library). Credit is not required; it is given with thanks.

Takes were fetched as lossless FLAC from https://github.com/blkpanfa/sidekick-sounds (CC0, SHA-256 checked against its
manifest), trimmed to the shot, faded, peak-normalised to -1 dBFS and encoded to MP3 (near: stereo 160 kb/s, mid: mono 96 kb/s).

| Game file | Source take |
|---|---|
| `ar_near_0.mp3` | `gun/automatic/ak-47-near-shot1.flac` |
| `ar_near_1.mp3` | `gun/automatic/ak-47-near-shot2.flac` |
| `ar_near_2.mp3` | `gun/automatic/ak-47-near-shot3.flac` |
| `ar_near_3.mp3` | `gun/automatic/ak-47-near-shot4.flac` |
| `ar_mid_0.mp3` | `gun/automatic/ak-47-mid-shot1.flac` |
| `ar_mid_1.mp3` | `gun/automatic/ak-47-mid-shot2.flac` |
| `smg_near_0.mp3` | `gun/automatic/carl-gustav-m45-near-shot1.flac` |
| `smg_near_1.mp3` | `gun/automatic/carl-gustav-m45-near-shot2.flac` |
| `smg_near_2.mp3` | `gun/automatic/carl-gustav-m45-near-shot3.flac` |
| `smg_mid_0.mp3` | `gun/automatic/carl-gustav-m45-mid-shot1.flac` |
| `smg_mid_1.mp3` | `gun/automatic/carl-gustav-m45-mid-shot2.flac` |
| `smg_mid_2.mp3` | `gun/automatic/carl-gustav-m45-mid-shot3.flac` |
| `pistol_near_0.mp3` | `gun/pistol/walther-ppq-near-shot1.flac` |
| `pistol_near_1.mp3` | `gun/pistol/walther-ppq-near-shot2.flac` |
| `pistol_near_2.mp3` | `gun/pistol/walther-ppq-near-shot3.flac` |
| `pistol_mid_0.mp3` | `gun/pistol/walther-ppq-mid-shot1.flac` |
| `pistol_mid_1.mp3` | `gun/pistol/walther-ppq-mid-shot2.flac` |
| `shotgun_near_0.mp3` | `gun/shotgun/mossberg-near-shot1.flac` |
| `shotgun_near_1.mp3` | `gun/shotgun/mossberg-near-shot2.flac` |
| `shotgun_mid_0.mp3` | `gun/shotgun/mossberg-mid-shot1.flac` |
| `shotgun_mid_1.mp3` | `gun/shotgun/mossberg-mid-shot2.flac` |
| `shotgun_mid_2.mp3` | `gun/shotgun/mossberg-mid-shot3.flac` |
| `sniper_near_0.mp3` | `gun/rifle/springfield-1917-3006-near-shot1.flac` |
| `sniper_near_1.mp3` | `gun/rifle/springfield-1917-3006-near-shot2.flac` |
| `sniper_mid_0.mp3` | `gun/rifle/springfield-1917-3006-mid-shot1.flac` |
| `sniper_mid_1.mp3` | `gun/rifle/springfield-1917-3006-mid-shot2.flac` |
| `lmg_near_0.mp3` | `gun/rifle/sks-near-shot1.flac` |
| `lmg_near_1.mp3` | `gun/rifle/sks-near-shot2.flac` |
| `lmg_near_2.mp3` | `gun/rifle/sks-near-shot3.flac` |
| `lmg_near_3.mp3` | `gun/rifle/sks-near-shot4.flac` |
| `lmg_mid_0.mp3` | `gun/rifle/sks-mid-shot1.flac` |
| `lmg_mid_1.mp3` | `gun/rifle/sks-mid-shot2.flac` |
| `lmg_mid_2.mp3` | `gun/rifle/sks-mid-shot3.flac` |

The game does not load these files: `build_guns.py` layers them into the shots in `assets/audio/guns332`.
