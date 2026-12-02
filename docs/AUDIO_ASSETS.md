# Audio asset manifest

## Browser field recordings

The checked-in recordings are served locally. The browser uses alternating excerpts, filters, gain, stereo placement, and crossfades at playback time.

| Asset | Recording and author | Licence and local changes |
| --- | --- | --- |
| `window-rain.ogg` | [Rain against the Window](https://commons.wikimedia.org/wiki/File:Rain_against_the_window.ogg), Cori Samuel | Public domain, source file |
| `fireplace.mp3` | [Fireplace.wav](https://freesound.org/people/BonnyOrbit/sounds/484337/), BonnyOrbit | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), Freesound HQ preview |
| `shore.ogg` | [Oceanwavescrushing](https://commons.wikimedia.org/wiki/File:Oceanwavescrushing.ogg), Luftrum | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), source file |
| `cafe.ogg` | [Cafe ambiance](https://commons.wikimedia.org/wiki/File:Cafe_ambiance.ogg), Marble Toast | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), four-minute excerpt from 1:30, stream copied |
| `train.mp3` | [Ambient Noise – Travel by Train – Around Interlaken, Switzerland](https://freesound.org/people/Erbsland-Music/sounds/628663/), Erbsland-Music | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), Freesound HQ preview |
| `thunder.ogg` | [Rain and thunder](https://commons.wikimedia.org/wiki/File:Rain_and_thunder.ogg), Caesar | Public domain, source file |
| `creek.ogg` | [Forest lawn creek](https://commons.wikimedia.org/wiki/File:Forest_lawn_creek.ogg), Dsw4 | Public domain, 165-second excerpt from 0:40, stream copied |
| `summer-night.mp3` | [Insects and frogs at night.wav](https://freesound.org/people/nervousneal/sounds/342191/), nervousneal | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), Freesound HQ preview |
| `city.mp3` | [Urban Street on a Rainy Afternoon](https://commons.wikimedia.org/wiki/File:Urban_Street_on_a_Rainy_Afternoon.flac), Extemporalist | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), 165 seconds from 1:35 of the Commons MP3 transcode, stream copied |
| `indoor-rain.mp3` | [RAIN on glass window.wav](https://freesound.org/people/nicoproson/sounds/648529/), nicoproson | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), Freesound HQ preview |
| `rain-room-tone.mp3` | [Roomtone with rain, open window](https://freesound.org/people/Chris.sonido.peru/sounds/855889/), Chris.sonido.peru | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), 140 seconds from 0:25 of the Freesound HQ preview, stream copied |
| `window-taps.mp3` | [Raindrops tapping against window interior 02](https://freesound.org/people/fluctuating_frequency/sounds/752100/), fluctuating_frequency | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), Freesound HQ preview |
| `stereo-campfire.mp3` | [Campfire.wav](https://freesound.org/people/Spandau/sounds/40699/), Spandau | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), 150 seconds from 0:15 of the Freesound HQ preview, stream copied |
| `pine-fire.mp3` | [Fireplace Burning](https://freesound.org/people/AugustSandberg/sounds/508844/), AugustSandberg | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), Freesound HQ preview |

Rainy Room uses its own indoor rain and pane recordings. Forest Cabin pairs a stereo campfire bed with selected short pine-fire excerpts for the individual log pops. The app varies those pane and log excerpts without selecting the same one twice in a row.

## Generated sounds

All WAV files are generated on-device by `AudioSynthesizer.kt` using deterministic original synthesis code. The app bundles no third-party recordings. The generated WAVs have no third-party asset licence or attribution requirement.

| Scene | Generated loops | Generated events |
| --- | --- | --- |
| Rainy Room | Window rain, room tone, distant traffic | Window droplets, far thunder |
| Night Train | Carriage hum, rail rhythm, night wind | Tunnels, passing trains |
| Forest Cabin | Fire, roof rain, forest wind | Timber creaks, distant owl |
| Ocean at Night | Rolling surf, shore wash, sea breeze | Breaking waves, distant thunder |
| Café | Conversation murmur, street ambience, rain outside | Cups and saucers, espresso steam |

Any future recording should have its source, author, licence, attribution text, and edits recorded here before distribution.
