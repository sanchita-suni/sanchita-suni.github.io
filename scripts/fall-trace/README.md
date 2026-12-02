# Fall Detection cover: a real fall, drawn as a signal

`public/work/fall-detection/fall_trace.mp4` and `fall_trace_poster.jpg` come from here.

1. `trace_data.py` uses the Fall-Detection repo's own SisFall loader, splits and training code
   to retrain the 16-8-4 autoencoder on split 0 (as in the benchmark), sets that split's 5 %
   false-alarm threshold on validation ADL windows, and writes `trace.json` for one fall trial:
   acceleration magnitude at 20 Hz and the score of every window.

       python evaluation/sisfall/download.py        # in the Fall-Detection repo
       python evaluation/sisfall/loader.py          # builds the 20 Hz cache
       python trace_data.py <Fall-Detection repo> <out dir>                 # lists F01 trials
       python trace_data.py <Fall-Detection repo> <out dir> F01_SA15_R05    # writes trace.json

2. `render_trace.mjs` draws the loop on a canvas in Chromium and encodes it with ffmpeg:

       node scripts/fall-trace/render_trace.mjs scripts/fall-trace/trace.json <out dir> .

The trial used: **F01_SA15_R05** (forward fall after a slip while walking; subject SA15 is in
split 0's held-out test set). Impact at 7.15 s; the first window above the threshold ends at
7.5 s (the "flagged" marker), and the 2-in-a-row alert fires at 8.75 s.

SisFall: Sucerquia, Lopez and Vargas-Bonilla, Sensors 17(1):198, 2017, CC BY 4.0.
