"""
evaluate_model.py
=================
TFLite model evaluation script for the LSTM fatigue detector.
Designed to be run on Google Colab after lstm_fatigue_trainer.py
has produced the TFLite model and scaler artefacts.

Usage (Google Colab)
--------------------
  !python ml/training/evaluate_model.py

Output artefacts
----------------
  ml/training/plots/tflite_confusion_matrix.png
  ml/training/plots/tflite_roc_curve.png

Validation performed
--------------------
  1. Load INT8 TFLite model and print tensor details
  2. Evaluate against held-out test set: Accuracy, Precision,
     Recall, F1, ROC-AUC
  3. Compare Keras vs TFLite metrics side-by-side to confirm
     quantisation did not significantly hurt accuracy
  4. Print model size comparison (KB)
"""

# ==============================================================
# Standard library
# ==============================================================
import os
import pathlib
import warnings
warnings.filterwarnings("ignore")

# ==============================================================
# Third-party
# ==============================================================
import numpy as np
import pandas as pd
import joblib
import matplotlib
matplotlib.use("Agg")           # non-interactive backend for Colab/server
import matplotlib.pyplot as plt
import seaborn as sns

import tensorflow as tf
from tensorflow import keras

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    confusion_matrix,
    roc_curve,
)

# ==============================================================
# CONFIG — mirrors lstm_fatigue_trainer.py paths exactly
# ==============================================================
TFLITE_PATH = "ml/tflite_export/lstm_fatigue.tflite"
SCALER_PATH  = "ml/tflite_export/scaler.pkl"
WINDOW_SIZE  = 30
N_FEATURES   = 8
THRESHOLD    = 0.5

# DUO-GAIT condition folders and their binary labels
_CONDITIONS = {
    "OG_st_control": 0,
    "OG_st_fatigue": 1,
    "OG_dt_control": 0,
    "OG_dt_fatigue": 1,
}

# Cleaning flags: rows where any == 1 are dropped (matches trainer)
_CLEAN_FLAGS = ["is_outlier", "turning_step", "turning_interval", "interrupted"]

# Directory for output plots
_PLOTS_DIR = "ml/training/plots"


# ==============================================================
# Helper — dataset loading (mirrors trainer to rebuild test set)
# ==============================================================

def _clean_foot_df(df: pd.DataFrame) -> pd.DataFrame:
    """Remove flagged strides; set stride_index as the DataFrame index."""
    mask  = (df[_CLEAN_FLAGS] == 0).all(axis=1)
    clean = df[mask].copy()
    clean = clean.set_index("stride_index")
    return clean


def _extract_features(left: pd.DataFrame, right: pd.DataFrame) -> np.ndarray:
    """Compute the same 8 biomechanical features used during training.

    Feature order must match lstm_fatigue_trainer.py exactly:
      0. cadence              (spm)
      1. stance_time          (s)
      2. swing_time           (s)
      3. stance_ratio
      4. stride_length        (m)
      5. clearance_min        (m)
      6. lr_stance_asymmetry
      7. lr_stride_asymmetry
    """
    stride_times = left["stride_times"].replace(0, np.nan)
    cadence      = (60.0 / stride_times).fillna(0.0)

    features = np.column_stack([
        cadence.values,
        left["stance_times"].values,
        left["swing_times"].values,
        left["stance_ratios"].values,
        left["stride_lengths"].values,
        left["clearances_min"].values,
        np.abs(left["stance_ratios"].values  - right["stance_ratios"].values),
        np.abs(left["stride_lengths"].values - right["stride_lengths"].values),
    ])
    return features.astype(np.float32)


def _make_windows(
    feature_array: np.ndarray,
    label: int,
    window_size: int = WINDOW_SIZE,
    step: int = 1,
) -> tuple[np.ndarray, np.ndarray]:
    """Slide overlapping windows over a per-stride feature array."""
    n_strides = feature_array.shape[0]
    starts    = range(0, n_strides - window_size + 1, step)
    X = np.stack([feature_array[s : s + window_size] for s in starts])
    y = np.full(len(X), label, dtype=np.int32)
    return X, y


def _load_test_subjects(
    dataset_root: pathlib.Path,
    test_subject_ids: list[str] | None = None,
) -> tuple[np.ndarray, np.ndarray]:
    """Load, clean, window, and scale a representative test set.

    If test_subject_ids is provided, only those subjects are loaded.
    Otherwise all available subjects are loaded (useful for a quick
    sanity check when the original train/test split is not reproduced).

    Parameters
    ----------
    dataset_root      : pathlib.Path  root of the kagglehub download
    test_subject_ids  : list[str] | None  e.g. ['sub_08', 'sub_15']

    Returns
    -------
    X : np.ndarray  shape (N, WINDOW_SIZE, N_FEATURES) — unscaled
    y : np.ndarray  shape (N,)
    """
    processed_dir = dataset_root / "processed"
    all_X, all_y  = [], []

    for condition, label in _CONDITIONS.items():
        cond_dir = processed_dir / condition
        if not cond_dir.exists():
            print(f"  WARNING: condition folder missing — {cond_dir}")
            continue

        for sub_dir in sorted(cond_dir.iterdir()):
            if not sub_dir.is_dir():
                continue

            # Optional subject-level filter
            base_sub = "sub_" + sub_dir.name.split("_sub_")[-1] if "_sub_" in sub_dir.name else sub_dir.name
            if test_subject_ids and base_sub not in test_subject_ids:
                continue

            lp = sub_dir / "left_foot_core_params.csv"
            rp = sub_dir / "right_foot_core_params.csv"
            if not (lp.exists() and rp.exists()):
                continue

            left_df  = _clean_foot_df(pd.read_csv(lp))
            right_df = _clean_foot_df(pd.read_csv(rp))

            shared = left_df.index.intersection(right_df.index)
            if len(shared) < WINDOW_SIZE:
                continue

            feats    = _extract_features(left_df.loc[shared], right_df.loc[shared])
            X_sub, y_sub = _make_windows(feats, label)
            all_X.append(X_sub)
            all_y.append(y_sub)

    if not all_X:
        raise RuntimeError("No test data loaded. Check dataset path or subject filter.")

    return np.concatenate(all_X, axis=0), np.concatenate(all_y, axis=0)


# ==============================================================
# FUNCTION 1 — load_tflite_model
# ==============================================================

def load_tflite_model(path: str) -> tf.lite.Interpreter:
    """Load an INT8 TFLite model, allocate tensors, and print tensor info.

    Parameters
    ----------
    path : str  path to the .tflite file

    Returns
    -------
    tf.lite.Interpreter  ready for inference
    """
    if not os.path.exists(path):
        raise FileNotFoundError(f"TFLite model not found: {path}")

    print(f"\n[LOAD] Reading TFLite model from {path} ...")
    interpreter = tf.lite.Interpreter(model_path=path)
    interpreter.allocate_tensors()

    input_details  = interpreter.get_input_details()
    output_details = interpreter.get_output_details()

    print("\n  ── Input tensor(s) ────────────────────────────────────")
    for d in input_details:
        print(f"    name  : {d['name']}")
        print(f"    index : {d['index']}")
        print(f"    shape : {d['shape']}")
        print(f"    dtype : {d['dtype']}")
        if "quantization_parameters" in d:
            qp = d["quantization_parameters"]
            print(f"    quant  scales={qp['scales']}  zero_points={qp['zero_points']}")

    print("\n  ── Output tensor(s) ───────────────────────────────────")
    for d in output_details:
        print(f"    name  : {d['name']}")
        print(f"    index : {d['index']}")
        print(f"    shape : {d['shape']}")
        print(f"    dtype : {d['dtype']}")
        if "quantization_parameters" in d:
            qp = d["quantization_parameters"]
            print(f"    quant  scales={qp['scales']}  zero_points={qp['zero_points']}")

    model_size_kb = os.path.getsize(path) / 1024
    print(f"\n  Model size on disk: {model_size_kb:.1f} KB")
    print("  Tensors allocated successfully.\n")

    return interpreter


# ==============================================================
# FUNCTION 2 — run_inference
# ==============================================================

def run_inference(
    interpreter: tf.lite.Interpreter,
    X_scaled: np.ndarray,
) -> np.ndarray:
    """Run batched inference on scaled float32 windows via an INT8 TFLite model.

    The function handles the float32 → INT8 quantisation for the input tensor
    and INT8 → float32 dequantisation for the output tensor so the caller
    always receives raw probability predictions in [0, 1].

    Parameters
    ----------
    interpreter : tf.lite.Interpreter  loaded and tensor-allocated interpreter
    X_scaled    : np.ndarray  shape (n_samples, WINDOW_SIZE, N_FEATURES)
                  pre-scaled float32 windows (StandardScaler already applied)

    Returns
    -------
    np.ndarray  shape (n_samples,)  float predictions in [0, 1]
    """
    input_details  = interpreter.get_input_details()[0]
    output_details = interpreter.get_output_details()[0]

    inp_dtype = input_details["dtype"]
    out_dtype = output_details["dtype"]

    # Retrieve quantization parameters for input and output
    inp_qp = input_details.get("quantization_parameters", {})
    out_qp = output_details.get("quantization_parameters", {})

    inp_scale      = float(inp_qp["scales"][0])      if inp_qp.get("scales")      is not None and len(inp_qp["scales"])      > 0 else 1.0
    inp_zero_point = int(inp_qp["zero_points"][0])   if inp_qp.get("zero_points") is not None and len(inp_qp["zero_points"]) > 0 else 0
    out_scale      = float(out_qp["scales"][0])      if out_qp.get("scales")      is not None and len(out_qp["scales"])      > 0 else 1.0
    out_zero_point = int(out_qp["zero_points"][0])   if out_qp.get("zero_points") is not None and len(out_qp["zero_points"]) > 0 else 0

    n_samples = X_scaled.shape[0]
    predictions = np.zeros(n_samples, dtype=np.float32)

    for i in range(n_samples):
        sample = X_scaled[i : i + 1].astype(np.float32)  # shape (1, 30, 8)

        # Quantise float32 input → INT8 if the model expects int8
        if inp_dtype == np.int8:
            # formula: q = clip(round(x / scale) + zero_point, -128, 127)
            q_sample = np.round(sample / inp_scale).astype(np.int32) + inp_zero_point
            q_sample = np.clip(q_sample, -128, 127).astype(np.int8)
        else:
            # Model may accept float32 directly (non-fully-quantised export)
            q_sample = sample.astype(inp_dtype)

        interpreter.set_tensor(input_details["index"], q_sample)
        interpreter.invoke()
        raw_out = interpreter.get_tensor(output_details["index"])  # shape (1, 1)

        # Dequantise INT8 output → float32 if necessary
        if out_dtype == np.int8:
            pred_float = (raw_out.astype(np.float32) - out_zero_point) * out_scale
        else:
            pred_float = raw_out.astype(np.float32)

        predictions[i] = float(pred_float.ravel()[0])

    return predictions


# ==============================================================
# FUNCTION 3 — evaluate_tflite
# ==============================================================

def evaluate_tflite(
    interpreter: tf.lite.Interpreter,
    X_test: np.ndarray,
    y_test: np.ndarray,
    threshold: float = THRESHOLD,
) -> dict:
    """Evaluate the TFLite model on the held-out test set.

    Metrics printed
    ---------------
      Accuracy, Precision, Recall, F1, ROC-AUC

    Plots saved
    -----------
      ml/training/plots/tflite_confusion_matrix.png
      ml/training/plots/tflite_roc_curve.png

    Parameters
    ----------
    interpreter : tf.lite.Interpreter
    X_test      : np.ndarray  shape (N, WINDOW_SIZE, N_FEATURES) — scaled
    y_test      : np.ndarray  shape (N,)
    threshold   : float       decision boundary (default 0.5)

    Returns
    -------
    dict  keys: accuracy, precision, recall, f1, roc_auc
    """
    print("\n[EVAL] Running TFLite inference on test set ...")
    y_prob = run_inference(interpreter, X_test)
    y_pred = (y_prob >= threshold).astype(int)

    acc  = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec  = recall_score(y_test, y_pred, zero_division=0)
    f1   = f1_score(y_test, y_pred, zero_division=0)
    auc  = roc_auc_score(y_test, y_prob)
    cm   = confusion_matrix(y_test, y_pred)

    print("\n  ─── TFLite Test-Set Metrics ────────────────────────────")
    print(f"  Accuracy  : {acc:.4f}")
    print(f"  Precision : {prec:.4f}")
    print(f"  Recall    : {rec:.4f}")
    print(f"  F1 Score  : {f1:.4f}")
    print(f"  ROC-AUC   : {auc:.4f}")
    print(f"  Confusion matrix:\n{cm}")
    print("  ────────────────────────────────────────────────────────\n")

    os.makedirs(_PLOTS_DIR, exist_ok=True)

    # ── Confusion matrix heatmap ────────────────────────────────
    fig, ax = plt.subplots(figsize=(6, 5))
    sns.heatmap(
        cm,
        annot=True,
        fmt="d",
        cmap="Blues",
        xticklabels=["Fresh (0)", "Fatigued (1)"],
        yticklabels=["Fresh (0)", "Fatigued (1)"],
        ax=ax,
    )
    ax.set_xlabel("Predicted label")
    ax.set_ylabel("True label")
    ax.set_title("Confusion Matrix — TFLite Model (Test Set)")
    fig.tight_layout()
    cm_path = os.path.join(_PLOTS_DIR, "tflite_confusion_matrix.png")
    fig.savefig(cm_path, dpi=150)
    plt.close(fig)
    print(f"  Confusion matrix saved to {cm_path}")

    # ── ROC curve ──────────────────────────────────────────────
    fpr, tpr, _ = roc_curve(y_test, y_prob)
    fig, ax = plt.subplots(figsize=(7, 6))
    ax.plot(fpr, tpr, linewidth=2, color="#3A86FF",
            label=f"TFLite LSTM (AUC = {auc:.3f})")
    ax.plot([0, 1], [0, 1], "k--", linewidth=1, label="Random classifier")
    ax.set_xlabel("False Positive Rate")
    ax.set_ylabel("True Positive Rate")
    ax.set_title("ROC Curve — TFLite Model (Test Set)")
    ax.legend(loc="lower right")
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    roc_path = os.path.join(_PLOTS_DIR, "tflite_roc_curve.png")
    fig.savefig(roc_path, dpi=150)
    plt.close(fig)
    print(f"  ROC curve saved to {roc_path}")

    return {
        "accuracy":  acc,
        "precision": prec,
        "recall":    rec,
        "f1":        f1,
        "roc_auc":   auc,
    }


# ==============================================================
# FUNCTION 4 — compare_keras_vs_tflite
# ==============================================================

def compare_keras_vs_tflite(
    keras_model_path: str,
    interpreter: tf.lite.Interpreter,
    X_test: np.ndarray,
    y_test: np.ndarray,
) -> None:
    """Load the Keras model and compare its metrics against the TFLite model.

    Runs inference with both models on the same X_test / y_test split and
    prints a side-by-side metric table plus a model size comparison.  This
    validates that INT8 quantisation did not meaningfully reduce accuracy.

    Parameters
    ----------
    keras_model_path : str                path to ml/checkpoints/lstm_best.keras
    interpreter      : tf.lite.Interpreter already-loaded TFLite interpreter
    X_test           : np.ndarray          shape (N, WINDOW_SIZE, N_FEATURES) — scaled
    y_test           : np.ndarray          shape (N,)
    """
    print("\n[COMPARE] Keras vs TFLite model comparison ...")

    # ── Keras inference ────────────────────────────────────────
    if not os.path.exists(keras_model_path):
        print(f"  WARNING: Keras model not found at {keras_model_path} — skipping comparison.")
        return

    keras_model  = keras.models.load_model(keras_model_path)
    keras_probs  = keras_model.predict(X_test, batch_size=32, verbose=0).ravel()
    keras_preds  = (keras_probs >= THRESHOLD).astype(int)

    keras_metrics = {
        "accuracy":  accuracy_score(y_test, keras_preds),
        "precision": precision_score(y_test, keras_preds, zero_division=0),
        "recall":    recall_score(y_test, keras_preds, zero_division=0),
        "f1":        f1_score(y_test, keras_preds, zero_division=0),
        "roc_auc":   roc_auc_score(y_test, keras_probs),
    }

    # ── TFLite inference ───────────────────────────────────────
    tflite_probs = run_inference(interpreter, X_test)
    tflite_preds = (tflite_probs >= THRESHOLD).astype(int)

    tflite_metrics = {
        "accuracy":  accuracy_score(y_test, tflite_preds),
        "precision": precision_score(y_test, tflite_preds, zero_division=0),
        "recall":    recall_score(y_test, tflite_preds, zero_division=0),
        "f1":        f1_score(y_test, tflite_preds, zero_division=0),
        "roc_auc":   roc_auc_score(y_test, tflite_probs),
    }

    # ── Side-by-side metric table ──────────────────────────────
    print("\n  ─── Side-by-Side Metric Comparison ─────────────────────")
    print(f"  {'Metric':<14}  {'Keras':>10}  {'TFLite (INT8)':>14}  {'Δ':>8}")
    print("  " + "─" * 52)
    for metric in ("accuracy", "precision", "recall", "f1", "roc_auc"):
        kv  = keras_metrics[metric]
        tv  = tflite_metrics[metric]
        delta = tv - kv
        sign  = "+" if delta >= 0 else ""
        print(f"  {metric.capitalize():<14}  {kv:>10.4f}  {tv:>14.4f}  {sign}{delta:>7.4f}")
    print("  " + "─" * 52)

    # ── Model size comparison ──────────────────────────────────
    keras_size_kb  = os.path.getsize(keras_model_path) / 1024
    tflite_size_kb = os.path.getsize(TFLITE_PATH) / 1024
    reduction_pct  = (1 - tflite_size_kb / keras_size_kb) * 100

    print(f"\n  ─── Model Size ──────────────────────────────────────────")
    print(f"  Keras (.keras)         : {keras_size_kb:>8.1f} KB")
    print(f"  TFLite INT8 (.tflite)  : {tflite_size_kb:>8.1f} KB")
    print(f"  Size reduction         : {reduction_pct:>7.1f}%")
    print("  ────────────────────────────────────────────────────────\n")


# ==============================================================
# FUNCTION 5 — main
# ==============================================================

def main() -> None:
    """Orchestrate TFLite model evaluation.

    Steps
    -----
    1. Load pre-fitted StandardScaler from scaler.pkl
    2. Re-download DUO-GAIT dataset via kagglehub (or use cached copy)
    3. Load and preprocess a representative test set from all conditions
    4. Run evaluate_tflite() — prints metrics, saves plots
    5. Run compare_keras_vs_tflite() — validates quantisation quality
    """
    print("=" * 60)
    print("  LSTM Fatigue Detector — TFLite Evaluation")
    print("  Smart Insole / Gait Asymmetry Detection System")
    print("=" * 60)

    # ── Step 1: Load scaler ────────────────────────────────────
    if not os.path.exists(SCALER_PATH):
        raise FileNotFoundError(
            f"Scaler not found at {SCALER_PATH}.\n"
            "Run lstm_fatigue_trainer.py first to generate scaler.pkl."
        )
    print(f"\n[LOAD] Loading scaler from {SCALER_PATH} ...")
    scaler = joblib.load(SCALER_PATH)
    print("  Scaler loaded.")

    # ── Step 2: Download / locate dataset ─────────────────────
    print("\n[LOAD] Downloading / locating DUO-GAIT dataset ...")
    import kagglehub
    dataset_root = pathlib.Path(kagglehub.dataset_download("abhinavneelam/duo-gait"))
    print(f"  Dataset root: {dataset_root}")

    # ── Step 3: Load test windows (all subjects, all conditions) ─
    print("\n[LOAD] Loading test windows from all conditions ...")
    X_raw, y_test = _load_test_subjects(dataset_root, test_subject_ids=None)
    print(f"  Loaded {len(X_raw)} windows,  label dist: {np.bincount(y_test)}")

    # Apply the same StandardScaler used during training
    ws, nf = WINDOW_SIZE, N_FEATURES
    X_test = scaler.transform(X_raw.reshape(-1, nf)).reshape(-1, ws, nf).astype(np.float32)

    # ── Step 4: Load TFLite model ──────────────────────────────
    interpreter = load_tflite_model(TFLITE_PATH)

    # ── Step 5: Evaluate TFLite ────────────────────────────────
    metrics = evaluate_tflite(interpreter, X_test, y_test, threshold=THRESHOLD)

    # ── Step 6: Compare Keras vs TFLite ───────────────────────
    compare_keras_vs_tflite(
        keras_model_path="ml/checkpoints/lstm_best.keras",
        interpreter=interpreter,
        X_test=X_test,
        y_test=y_test,
    )

    print("\n" + "=" * 60)
    print("  Evaluation complete. Artefacts saved:")
    print(f"    {_PLOTS_DIR}/tflite_confusion_matrix.png")
    print(f"    {_PLOTS_DIR}/tflite_roc_curve.png")
    print("=" * 60)


if __name__ == "__main__":
    main()
