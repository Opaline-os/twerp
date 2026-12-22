# How the wake words were trained

Two small networks (about 50,000 numbers each) run on the Echo. One listens for "Hey Twerp", the other for "Okay Twerp" and "Twerp". Both score the last 1.3 seconds of sound every 80 ms, and two scores in a row have to agree.

These are the scripts as they were used, not a polished kit. They expect the voices and noise to be downloaded first.

| Script | What it does |
|---|---|
| `kok.py` | Natural voices saying the names, and things that sound close (Kokoro) |
| `syn.py`, `syn_b.py` | More speakers, more robotic (Piper) |
| `data*.py` | Mixes them with rooms, distance, yelling, speech and noise |
| `train4.py` | Trains one listener, then drills it on whatever fooled it |
| `far.py`, `final.py`, `read.py` | Tests at four simulated distances |
| `export.py` | Packs both into `../assets` |

Speech and noise come from [MS-SNSD](https://github.com/microsoft/MS-SNSD). Voices run through [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx). The recordings of a real person used for the last test are not included.
