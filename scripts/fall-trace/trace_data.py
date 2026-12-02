"""Data for the Fall Detection cover: one SisFall F01 trial from a held-out subject, its
acceleration magnitude at 20 Hz, and the per-window score of the SisFall-trained 16-8-4
autoencoder (split 0 of the benchmark), with that split's 5% FAR threshold.

Uses the repo's own loader, splits and training code, so the model matches the benchmark.
Usage: python trace_data.py <repo> <out_dir> [trial_name]
"""
import json
import sys
from pathlib import Path

REPO = Path(sys.argv[1]).resolve()
OUT = Path(sys.argv[2]).resolve()
PICK = sys.argv[3] if len(sys.argv) > 3 else None
sys.path.insert(0, str(REPO))
sys.path.insert(0, str(REPO / "evaluation" / "sisfall"))

import numpy as np  # noqa: E402
import tensorflow as tf  # noqa: E402

import loader  # noqa: E402
import train as T  # noqa: E402

FS = loader.FS
cache = OUT / "split0_scores.npz"
d = loader.load()
X_all, w_trial, w_start = T.windows_of(d["trials"])
act = d["activity"].astype(str)
subj_t = d["subject"].astype(str)
subj = subj_t[w_trial]
is_adl = np.char.startswith(act[w_trial], "D")
sp = T.make_splits()[0]
fit = is_adl & np.isin(subj, sp["train"])
mon = is_adl & np.isin(subj, sp["val"])

if cache.exists():
    s = np.load(cache)["s"]
else:
    tf.config.experimental.enable_op_determinism()
    flat = X_all[fit].reshape(-1, X_all.shape[-1])
    mean, std = flat.mean(0), flat.std(0)
    std = np.where(std == 0, 1.0, std)
    Xn = ((X_all - mean) / std).astype(np.float32)
    model, h = T.train_one(Xn[fit], Xn[mon], (16, 8, 4), seed=sp["seed"])
    recon = model.predict(Xn, batch_size=1024, verbose=0)
    s = np.mean((Xn - recon) ** 2, axis=(1, 2)).astype(np.float32)
    np.savez_compressed(cache, s=s)
    print("epochs", len(h.history["loss"]), "best val", min(h.history["val_loss"]))

thr = float(np.quantile(s[mon], 0.95))  # evaluate.threshold_at on validation ADL windows
pub = json.loads((REPO / "evaluation" / "results" / "sisfall.json").read_text())
pub_thr = pub["per_split"][0]["ae_16_8_4"]["targets"]["5pct"]["threshold"]
print(f"split 0 test subjects {sp['test']}; 5% FAR threshold {thr:.4f} (published {pub_thr:.4f})")

end_s = (w_start + T.WINDOW) / FS
cands = []
for i in np.where((act == "F01") & np.isin(subj_t, sp["test"]))[0]:
    w = np.where(w_trial == i)[0]
    w = w[np.argsort(w_start[w])]
    pk = d["peak_idx"][i] / FS
    above = s[w] > thr
    # first window above threshold within the benchmark's detection window around the impact
    near = [j for j in range(len(w)) if above[j] and pk - 2.5 <= end_s[w[j]] <= pk + 6]
    # 2-in-a-row alert (firmware rule)
    alert = next((end_s[w[j]] for j in range(1, len(w)) if above[j] and above[j - 1] and pk - 2.5 <= end_s[w[j]] <= pk + 6), None)
    pre_false = int(above[end_s[w] < pk - 2.5].sum())
    cands.append((d["name"][i], i, pk, len(d["trials"][i]) / FS, end_s[w[near[0]]] if near else None, alert,
                  pre_false, float(d["peak_amag_raw"][i])))
for c in cands:
    print(f"{c[0]}  impact {c[2]:.2f}s  len {c[3]:.1f}s  first cross {c[4]}  alert {c[5]}  "
          f"windows above before impact {c[6]}  peak {c[7]:.1f} g")

if PICK:
    c = next(c for c in cands if c[0] == PICK)
    i, pk = c[1], c[2]
    w = np.where(w_trial == i)[0]
    w = w[np.argsort(w_start[w])]
    amag = d["trials"][i][:, 6]
    data = {
        "trial": PICK, "subject": str(subj_t[i]), "impact_s": pk, "fs": FS,
        "amag": [round(float(v), 4) for v in amag],
        "windows": [{"end_s": float(end_s[j]), "score": round(float(s[j]), 4)} for j in w],
        "threshold": thr, "first_cross_s": c[4], "alert_s": c[5],
    }
    (OUT / "trace.json").write_text(json.dumps(data))
    print("wrote", OUT / "trace.json")
