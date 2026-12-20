"""Build the 50 Hz mouth tracks from word boundaries and actual speech energy."""

import array
import json
import math
import re
import subprocess
from pathlib import Path
import cmudict

dictionary = cmudict.dict()
dictionary.update(
    {"yarba": [["Y", "AA1", "R", "B", "AH0"]], "muja": [["M", "UW1", "JH", "AH0"]]}
)
groups = [
    "P B M",
    "L N NG D T",
    "S Z SH ZH CH JH TH DH",
    "AH ER K G HH",
    "EH AE AY",
    "AA AW",
    "UW W",
    "UH OW R",
    "AO OY",
    "IH Y",
    "IY EY",
    "F V",
]
poses = {sound: i for i, group in enumerate(groups) for sound in group.split()}


def track(path):
    t = json.loads(path.read_text(encoding="utf8"))["timing"]
    samples = array.array(
        "h",
        subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                str(path.with_suffix(".mp3")),
                "-ar",
                "16000",
                "-ac",
                "1",
                "-f",
                "s16le",
                "-",
            ]
        ),
    )
    rms = [
        math.sqrt(sum(x * x for x in samples[i : i + 320]) / 320)
        for i in range(0, len(samples), 320)
    ]
    level = sorted(rms)[int(0.90 * len(rms))]
    timeline = ["0"] * len(rms)
    for word in re.finditer("[a-z]+(?:'[a-z]+)?", "".join(t["characters"]).lower()):
        start = t["character_start_times_seconds"][word.start()]
        end = t["character_end_times_seconds"][word.end() - 1]
        phones = dictionary.get(word.group(), [list(word.group().upper())])[0]
        weights = [1.7 if p[-1].isdigit() else 1 for p in phones]
        unit = (end - start) / sum(weights)
        for phone, w in zip(phones, weights):
            stop = start + unit * w
            shape = poses.get(phone.rstrip("012"), 3)
            for i in range(max(0, round(start * 50)), min(len(rms), round(stop * 50))):
                energy = max(rms[max(0, i - 1) : i + 2]) / level
                if energy < 0.035:
                    continue
                value = (
                    {5: 4, 4: 3, 8: 7, 10: 9, 3: 1}.get(shape, shape)
                    if energy < 0.36
                    else shape
                )
                timeline[i] = format(value, "x")
            start = stop
    return "".join(timeline)


root = Path("public/persona")
tracks = {
    str(p.relative_to(root).with_suffix("")).replace(chr(92), "/"): track(p)
    for p in sorted(root.rglob("*.json"))
    if p.with_suffix(".mp3").exists()
}
Path("src/components/chat/mouthTracks.json").write_text(
    json.dumps(tracks, indent=2) + "\n", encoding="utf8"
)
print(len(tracks), "tracks")
