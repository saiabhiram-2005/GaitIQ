"""
lstm_fatigue_trainer.py
=======================
LSTM-based fatigue progression detector for the AI-Powered Smart Insole system.

Pipeline overview
-----------------
1. Download DUO-GAIT dataset via kagglehub
2. Load and clean per-subject CSV files
3. Extract 8 biomechanical features per stride
4. Slide overlapping 30-stride windows to build (N, 30, 8) tensors
5. Subject-level train / val / test split (70 / 15 / 15)
6. Fit StandardScaler on training windows; persist to tflite_export/scaler.pkl
7. Build and train LSTM with early stopping
8. Evaluate on held-out test set; save diagnostic plots
9. Export INT8-quantised TFLite model

Targets
-------
  Class 0 — fresh / control
  Class 1 — fatigued

Output artefacts
----------------
  ml/checkpoints/lstm_best.keras      — best Keras model
  ml/tflite_export/lstm_fatigue.tflite — INT8 TFLite model
  ml/tflite_export/scaler.pkl         — fitted StandardScaler
  ml/training/plots/                  — diagnostic PNGs

Usage (Google Colab)
--------------------
  !pip install -r ml/requirements.txt
  !python ml/training/lstm_fatigue_trainer.py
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
from tensorflow.keras import layers

from sklearn.preprocessing import StandardScaler
from sklearn.utils.class_weight import compute_class_weight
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
# CONFIG — single source of truth for all hyperparameters
# ==============================================================
CONFIG = {
    # Windowing
    "window_size": 30,          # strides per LSTM input sequence
    "n_features": 8,            # biomechanical features per stride
    "window_step": 1,           # overlapping windows (stride=1)

    # Architecture (matches AGENTS.md spec exactly)
    "lstm_units_1": 64,
    "lstm_units_2": 32,
    "dense_units": 32,
    "dropout_rate": 0.3,
    "recurrent_dropout": 0.1,

    # Training
    "batch_size": 32,
    "epochs": 100,
    "learning_rate": 0.001,
    "early_stopping_patience": 10,
    "reduce_lr_patience": 5,
    "reduce_lr_factor": 0.5,
    "min_lr": 1e-6,

    # Subject-level split ratios (must sum to 1.0)
    "train_ratio": 0.70,
    "val_ratio": 0.15,
    "test_ratio": 0.15,

    # Paths (relative to repo root)
    "checkpoint_path": "ml/checkpoints/lstm_best.keras",
    "tflite_path": "ml/tflite_export/lstm_fatigue.tflite",
    "scaler_path": "ml/tflite_export/scaler.pkl",
    "plots_dir": "ml/training/plots",

    # Quantisation calibration samples
    "calibration_samples": 100,

    # Random seed for reproducibility
    "seed": 42,
}

# Cleaning flags: rows where any of these columns == 1 are dropped
_CLEAN_FLAGS = ["is_outlier", "turning_step", "turning_interval", "interrupted"]

# The 4 DUO-GAIT condition folders mapped to their binary label
_CONDITIONS = {
    "OG_st_control": 0,
    "OG_st_fatigue": 1,
    "OG_dt_control": 0,
    "OG_dt_fatigue": 1,
}


# ==============================================================
# STEP 1 — Dataset download
# ==============================================================

def download_dataset() -> pathlib.Path:
    """Download the DUO-GAIT dataset from Kaggle Hub.

    Returns
    -------
    pathlib.Path
        Root path of the downloaded dataset (parent of 'processed/').
    """
    print("\n[STEP 1] Downloading DUO-GAIT dataset via kagglehub ...")
    import kagglehub  # imported here so the rest of the script is importable without it
    dataset_root = pathlib.Path(kagglehub.dataset_download("abhinavneelam/duo-gait"))
    processed_dir = dataset_root / "processed"
    if not processed_dir.exists():
        raise FileNotFoundError(
            f"Expected 'processed/' subdirectory inside {dataset_root}. "
            "Check the kagglehub download path."
        )
    print(f"    Dataset root : {dataset_root}")
    print(f"    Processed dir: {processed_dir}")
    return dataset_root


# ==============================================================
# STEP 2 — Loading and cleaning
# ==============================================================

def _clean_foot_df(df: pd.DataFrame) -> pd.DataFrame:
    """Remove strides flagged as outlier, turning, or interrupted.

    Parameters
    ----------
    df : pd.DataFrame
        Raw CSV dataframe from a *_core_params.csv file.

    Returns
    -------
    pd.DataFrame
        Cleaned dataframe with bad strides removed, indexed by stride_index.
    """
    mask = (df[_CLEAN_FLAGS] == 0).all(axis=1)
    clean = df[mask].copy()
    clean = clean.set_index("stride_index")
    return clean


def load_all_subjects(dataset_root: pathlib.Path) -> list[dict]:
    """Walk all condition folders and load cleaned, aligned per-subject data.

    For each subject in each condition:
      - Loads left_foot_core_params.csv and right_foot_core_params.csv
      - Cleans both files (removes flagged strides)
      - Aligns them on shared stride_index values

    Parameters
    ----------
    dataset_root : pathlib.Path
        Root of the downloaded dataset (parent of 'processed/').

    Returns
    -------
    list[dict]
        Each dict has keys:
          'subject_id'  : str  e.g. 'OG_st_control_sub_01'
          'condition'   : str  e.g. 'OG_st_control'
          'label'       : int  0 (fresh) or 1 (fatigued)
          'left'        : pd.DataFrame  cleaned, stride_index as index
          'right'       : pd.DataFrame  cleaned, stride_index as index
    """
    print("\n[STEP 2] Loading and cleaning subject data ...")
    processed_dir = dataset_root / "processed"
    records = []

    for condition_name, label in _CONDITIONS.items():
        condition_dir = processed_dir / condition_name
        if not condition_dir.exists():
            print(f"    WARNING: condition folder not found — {condition_dir}")
            continue

        subject_dirs = sorted(condition_dir.iterdir())
        for sub_dir in subject_dirs:
            if not sub_dir.is_dir():
                continue

            left_path  = sub_dir / "left_foot_core_params.csv"
            right_path = sub_dir / "right_foot_core_params.csv"

            if not left_path.exists() or not right_path.exists():
                print(f"    WARNING: missing core_params in {sub_dir.name} — skipping")
                continue

            left_df  = _clean_foot_df(pd.read_csv(left_path))
            right_df = _clean_foot_df(pd.read_csv(right_path))

            # Keep only stride indices present in BOTH feet after cleaning
            shared_idx = left_df.index.intersection(right_df.index)
            if len(shared_idx) < CONFIG["window_size"]:
                print(
                    f"    WARNING: {condition_name}/{sub_dir.name} has only "
                    f"{len(shared_idx)} aligned strides — skipping (need ≥{CONFIG['window_size']})"
                )
                continue

            records.append({
                "subject_id": f"{condition_name}_{sub_dir.name}",
                "condition":  condition_name,
                "label":      label,
                "left":       left_df.loc[shared_idx],
                "right":      right_df.loc[shared_idx],
            })

    print(f"    Loaded {len(records)} valid subject-condition pairs.")
    return records


# ==============================================================
# STEP 3 — Feature extraction (8 features per stride)
# ==============================================================

def extract_features(left: pd.DataFrame, right: pd.DataFrame) -> np.ndarray:
    """Compute 8 biomechanical features for each aligned stride.

    Features
    --------
    0. cadence          (spm)  = 60 / stride_times  [left]
    1. stance_time      (s)    = stance_times        [left]
    2. swing_time       (s)    = swing_times         [left]
    3. stance_ratio            = stance_ratios       [left]
    4. stride_length    (m)    = stride_lengths      [left]
    5. clearance_min    (m)    = clearances_min      [left]
    6. lr_stance_asymmetry     = |left.stance_ratios  - right.stance_ratios|
    7. lr_stride_asymmetry     = |left.stride_lengths - right.stride_lengths|

    Parameters
    ----------
    left, right : pd.DataFrame
        Cleaned, aligned DataFrames (same index, same length).

    Returns
    -------
    np.ndarray  shape (n_strides, 8)
    """
    # Guard against division by zero in cadence computation
    stride_times = left["stride_times"].replace(0, np.nan)
    cadence = (60.0 / stride_times).fillna(0.0)

    features = np.column_stack([
        cadence.values,                                                      # 0
        left["stance_times"].values,                                          # 1
        left["swing_times"].values,                                           # 2
        left["stance_ratios"].values,                                         # 3
        left["stride_lengths"].values,                                        # 4
        left["clearances_min"].values,                                        # 5
        np.abs(left["stance_ratios"].values  - right["stance_ratios"].values),  # 6
        np.abs(left["stride_lengths"].values - right["stride_lengths"].values), # 7
    ])
    return features.astype(np.float32)


# ==============================================================
# STEP 4 — Windowing (overlapping 30-stride windows)
# ==============================================================

def make_windows(
    feature_array: np.ndarray,
    label: int,
    window_size: int,
    step: int,
) -> tuple[np.ndarray, np.ndarray]:
    """Slide a fixed-length window over a stride sequence.

    Parameters
    ----------
    feature_array : np.ndarray  shape (n_strides, n_features)
    label         : int         binary label for this sequence
    window_size   : int         number of strides per window (30)
    step          : int         sliding step (1 = fully overlapping)

    Returns
    -------
    X : np.ndarray  shape (n_windows, window_size, n_features)
    y : np.ndarray  shape (n_windows,)
    """
    n_strides = feature_array.shape[0]
    starts = range(0, n_strides - window_size + 1, step)
    X = np.stack([feature_array[s : s + window_size] for s in starts])
    y = np.full(len(X), label, dtype=np.int32)
    return X, y


def build_windowed_dataset(records: list[dict]) -> list[dict]:
    """Apply feature extraction and windowing to every subject record.

    Attaches 'X' and 'y' arrays to each record in-place and returns
    the list (records without enough strides are already excluded).

    Parameters
    ----------
    records : list[dict]  output from load_all_subjects()

    Returns
    -------
    list[dict]  same list, each dict now has 'X' and 'y' keys
    """
    print("\n[STEP 3+4] Extracting features and creating windows ...")
    ws   = CONFIG["window_size"]
    step = CONFIG["window_step"]

    total_windows = 0
    for rec in records:
        feats       = extract_features(rec["left"], rec["right"])
        rec["X"], rec["y"] = make_windows(feats, rec["label"], ws, step)
        total_windows += len(rec["X"])
        print(
            f"    {rec['subject_id']:40s}  "
            f"strides={len(feats):4d}  windows={len(rec['X']):4d}  label={rec['label']}"
        )

    print(f"    Total windows: {total_windows}")
    return records


# ==============================================================
# STEP 6 — Subject-level train / val / test split
# ==============================================================

def subject_split(
    records: list[dict],
    train_ratio: float,
    val_ratio: float,
    seed: int,
) -> tuple[list[dict], list[dict], list[dict]]:
    """Split records at the subject level to prevent data leakage.

    The 'subject_id' field has the format "{condition}_{sub_dir}", e.g.
    "OG_st_control_sub_01".  The same physical person (sub_01) therefore
    appears as up to four records — one per condition folder.  Splitting
    naively on record index would allow the same person to straddle the
    train/test boundary across conditions.

    This function:
      1. Extracts the unique base subject token (e.g. "sub_01") from
         every record's subject_id.
      2. Shuffles and splits those unique tokens 70 / 15 / 15.
      3. Assigns each record to the split that its base subject belongs to.

    This guarantees no physical subject's data appears in more than one
    split, regardless of how many condition folders they contributed to.

    Parameters
    ----------
    records     : list[dict]  windowed records (each has a 'subject_id' key)
    train_ratio : float
    val_ratio   : float
    seed        : int

    Returns
    -------
    train_records, val_records, test_records : list[dict]
    """
    print("\n[STEP 6] Splitting subjects into train / val / test ...")

    # ── 1. Extract unique base subject IDs ─────────────────────────────
    # subject_id format: "{condition}_sub_{number}"  e.g. "OG_st_control_sub_01"
    # The base subject is the trailing "sub_XX" token.
    def _base_subject(subject_id: str) -> str:
        """Return the physical-person token from a composite subject_id."""
        # Split on the literal '_sub_' separator introduced in load_all_subjects()
        return "sub_" + subject_id.split("_sub_")[1]

    unique_subjects = sorted({_base_subject(r["subject_id"]) for r in records})

    # ── 2. Shuffle and compute split boundaries ─────────────────────────
    rng = np.random.default_rng(seed)
    shuffled = rng.permutation(unique_subjects).tolist()

    n_train = int(len(shuffled) * train_ratio)
    n_val   = int(len(shuffled) * val_ratio)

    train_subjects = set(shuffled[:n_train])
    val_subjects   = set(shuffled[n_train : n_train + n_val])
    test_subjects  = set(shuffled[n_train + n_val :])

    print(f"    Unique physical subjects: {len(unique_subjects)}")
    print(f"    → train: {len(train_subjects)}  val: {len(val_subjects)}  test: {len(test_subjects)}")

    # ── 3. Assign records to splits by base subject membership ──────────
    train_recs = [r for r in records if _base_subject(r["subject_id"]) in train_subjects]
    val_recs   = [r for r in records if _base_subject(r["subject_id"]) in val_subjects]
    test_recs  = [r for r in records if _base_subject(r["subject_id"]) in test_subjects]

    def _summarise(split_name: str, recs: list[dict]) -> None:
        n_windows = sum(len(r["X"]) for r in recs)
        print(
            f"    {split_name:6s}: {len(recs):3d} records, "
            f"{n_windows:6d} windows, "
            f"label dist: {np.bincount([r['label'] for r in recs])}"
        )

    _summarise("train", train_recs)
    _summarise("val",   val_recs)
    _summarise("test",  test_recs)
    return train_recs, val_recs, test_recs


def concat_split(recs: list[dict]) -> tuple[np.ndarray, np.ndarray]:
    """Concatenate all X and y arrays from a list of subject records."""
    X = np.concatenate([r["X"] for r in recs], axis=0)
    y = np.concatenate([r["y"] for r in recs], axis=0)
    return X, y


# ==============================================================
# STEP 5 — Normalisation (fit on train only)
# ==============================================================

def fit_and_apply_scaler(
    X_train: np.ndarray,
    X_val: np.ndarray,
    X_test: np.ndarray,
    scaler_path: str,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Fit a StandardScaler on training data; transform val and test.

    The scaler is fitted on the 2-D view (n_samples*window_size, n_features)
    and then applied to keep per-feature statistics consistent.
    The fitted scaler is saved so that inference on the mobile app can
    reproduce identical normalisation.

    Parameters
    ----------
    X_train, X_val, X_test : np.ndarray  shape (N, 30, 8)
    scaler_path            : str          path to persist scaler.pkl

    Returns
    -------
    X_train_s, X_val_s, X_test_s : scaled arrays, same shapes as input
    """
    print("\n[STEP 5] Fitting StandardScaler on training data ...")
    ws, nf = CONFIG["window_size"], CONFIG["n_features"]

    scaler = StandardScaler()
    scaler.fit(X_train.reshape(-1, nf))

    X_train_s = scaler.transform(X_train.reshape(-1, nf)).reshape(-1, ws, nf)
    X_val_s   = scaler.transform(X_val.reshape(-1, nf)).reshape(-1, ws, nf)
    X_test_s  = scaler.transform(X_test.reshape(-1, nf)).reshape(-1, ws, nf)

    os.makedirs(os.path.dirname(scaler_path), exist_ok=True)
    joblib.dump(scaler, scaler_path)
    print(f"    Scaler saved to {scaler_path}")
    return X_train_s, X_val_s, X_test_s


# ==============================================================
# STEP 7 — Model definition
# ==============================================================

def build_model() -> keras.Model:
    """Construct the LSTM fatigue detector as specified in AGENTS.md.

    Architecture
    ------------
    Input  : (30, 8)  — window_size × n_features
    LSTM 1 : 64 units, return_sequences=True,  dropout=0.3, recurrent_dropout=0.1
    LSTM 2 : 32 units, return_sequences=False, dropout=0.3, recurrent_dropout=0.1
    Dense  : 32 units, ReLU
    Output : Dense(1), Sigmoid  → fatigue probability in [0, 1]

    Returns
    -------
    keras.Model  (uncompiled)
    """
    ws = CONFIG["window_size"]
    nf = CONFIG["n_features"]
    dr = CONFIG["dropout_rate"]
    rd = CONFIG["recurrent_dropout"]

    inputs = keras.Input(shape=(ws, nf), name="stride_window")

    x = layers.LSTM(
        CONFIG["lstm_units_1"],
        return_sequences=True,
        dropout=dr,
        recurrent_dropout=rd,
        name="lstm_1",
    )(inputs)

    x = layers.LSTM(
        CONFIG["lstm_units_2"],
        return_sequences=False,
        dropout=dr,
        recurrent_dropout=rd,
        name="lstm_2",
    )(x)

    x = layers.Dense(CONFIG["dense_units"], activation="relu", name="dense_1")(x)

    outputs = layers.Dense(1, activation="sigmoid", name="fatigue_score")(x)

    model = keras.Model(inputs=inputs, outputs=outputs, name="lstm_fatigue_detector")
    return model


def compile_model(model: keras.Model) -> keras.Model:
    """Compile the model with Adam, binary cross-entropy, and tracking metrics.

    Parameters
    ----------
    model : keras.Model  uncompiled model from build_model()

    Returns
    -------
    keras.Model  compiled model
    """
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=CONFIG["learning_rate"]),
        loss="binary_crossentropy",
        metrics=[
            "accuracy",
            keras.metrics.AUC(name="auc"),
            keras.metrics.Precision(name="precision"),
            keras.metrics.Recall(name="recall"),
        ],
    )
    model.summary()
    return model


# ==============================================================
# STEP 7 (cont.) — Training
# ==============================================================

def train_model(
    model: keras.Model,
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_val: np.ndarray,
    y_val: np.ndarray,
) -> keras.callbacks.History:
    """Train the LSTM model with early stopping, LR scheduling, and checkpointing.

    Class weights are computed automatically from the training labels so
    that class imbalance does not bias the model toward the majority class.

    Parameters
    ----------
    model            : keras.Model  compiled model
    X_train, y_train : training arrays
    X_val, y_val     : validation arrays

    Returns
    -------
    keras.callbacks.History  training history object
    """
    print("\n[STEP 7] Training LSTM model ...")

    # Compute per-class weights to handle label imbalance
    classes = np.unique(y_train)
    weights = compute_class_weight("balanced", classes=classes, y=y_train)
    class_weight_dict = dict(zip(classes.tolist(), weights.tolist()))
    print(f"    Class weights: {class_weight_dict}")

    # Ensure checkpoint directory exists
    os.makedirs(os.path.dirname(CONFIG["checkpoint_path"]), exist_ok=True)

    callbacks = [
        keras.callbacks.EarlyStopping(
            monitor="val_loss",
            patience=CONFIG["early_stopping_patience"],
            restore_best_weights=True,
            verbose=1,
        ),
        keras.callbacks.ModelCheckpoint(
            filepath=CONFIG["checkpoint_path"],
            monitor="val_loss",
            save_best_only=True,
            verbose=1,
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            factor=CONFIG["reduce_lr_factor"],
            patience=CONFIG["reduce_lr_patience"],
            min_lr=CONFIG["min_lr"],
            verbose=1,
        ),
    ]

    history = model.fit(
        X_train, y_train,
        validation_data=(X_val, y_val),
        epochs=CONFIG["epochs"],
        batch_size=CONFIG["batch_size"],
        class_weight=class_weight_dict,
        callbacks=callbacks,
        verbose=1,
    )

    print(f"    Training complete. Best model saved to {CONFIG['checkpoint_path']}")
    return history


# ==============================================================
# STEP 8 — Evaluation and plots
# ==============================================================

def evaluate_model(
    model: keras.Model,
    X_test: np.ndarray,
    y_test: np.ndarray,
    history: keras.callbacks.History,
    plots_dir: str,
) -> None:
    """Compute and print test-set metrics; save four diagnostic plots.

    Plots saved
    -----------
    1. loss_curve.png        — train vs val loss over epochs
    2. auc_curve.png         — train vs val AUC over epochs
    3. confusion_matrix.png  — heatmap of TP/FP/TN/FN counts
    4. roc_curve.png         — ROC curve with AUC annotation

    Parameters
    ----------
    model    : keras.Model  trained model
    X_test   : np.ndarray  shape (N, 30, 8)
    y_test   : np.ndarray  shape (N,)
    history  : keras.callbacks.History
    plots_dir: str  directory to save PNGs
    """
    print("\n[STEP 8] Evaluating on held-out test set ...")
    os.makedirs(plots_dir, exist_ok=True)

    # Raw probability predictions → binary labels at threshold 0.5
    y_prob = model.predict(X_test, batch_size=CONFIG["batch_size"], verbose=0).ravel()
    y_pred = (y_prob >= 0.5).astype(int)

    acc  = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec  = recall_score(y_test, y_pred, zero_division=0)
    f1   = f1_score(y_test, y_pred, zero_division=0)
    auc  = roc_auc_score(y_test, y_prob)
    cm   = confusion_matrix(y_test, y_pred)

    print("\n    ─── Test-Set Metrics ────────────────────────")
    print(f"    Accuracy  : {acc:.4f}")
    print(f"    Precision : {prec:.4f}")
    print(f"    Recall    : {rec:.4f}")
    print(f"    F1 Score  : {f1:.4f}")
    print(f"    ROC-AUC   : {auc:.4f}")
    print(f"    Confusion matrix:\n{cm}")
    print("    ─────────────────────────────────────────────\n")

    hist = history.history

    # ── 1. Loss curve ───────────────────────────────────────
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.plot(hist["loss"],     label="Train loss",      linewidth=2)
    ax.plot(hist["val_loss"], label="Val loss",        linewidth=2, linestyle="--")
    ax.set_xlabel("Epoch")
    ax.set_ylabel("Binary Cross-Entropy Loss")
    ax.set_title("Training vs Validation Loss")
    ax.legend()
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    fig.savefig(os.path.join(plots_dir, "loss_curve.png"), dpi=150)
    plt.close(fig)

    # ── 2. AUC curve ────────────────────────────────────────
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.plot(hist["auc"],     label="Train AUC", linewidth=2)
    ax.plot(hist["val_auc"], label="Val AUC",   linewidth=2, linestyle="--")
    ax.set_xlabel("Epoch")
    ax.set_ylabel("AUC")
    ax.set_title("Training vs Validation AUC")
    ax.legend()
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    fig.savefig(os.path.join(plots_dir, "auc_curve.png"), dpi=150)
    plt.close(fig)

    # ── 3. Confusion matrix heatmap ─────────────────────────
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
    ax.set_title("Confusion Matrix — Test Set")
    fig.tight_layout()
    fig.savefig(os.path.join(plots_dir, "confusion_matrix.png"), dpi=150)
    plt.close(fig)

    # ── 4. ROC curve ────────────────────────────────────────
    fpr, tpr, _ = roc_curve(y_test, y_prob)
    fig, ax = plt.subplots(figsize=(7, 6))
    ax.plot(fpr, tpr, linewidth=2, label=f"LSTM (AUC = {auc:.3f})")
    ax.plot([0, 1], [0, 1], "k--", linewidth=1, label="Random classifier")
    ax.set_xlabel("False Positive Rate")
    ax.set_ylabel("True Positive Rate")
    ax.set_title("ROC Curve — Test Set")
    ax.legend(loc="lower right")
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    fig.savefig(os.path.join(plots_dir, "roc_curve.png"), dpi=150)
    plt.close(fig)

    print(f"    Plots saved to {plots_dir}/")


# ==============================================================
# STEP 9 — TFLite INT8 export
# ==============================================================

def export_tflite(model: keras.Model, X_train_scaled: np.ndarray) -> None:
    """Quantise the Keras model to INT8 TFLite and save to disk.

    Uses 100 random training windows as the representative dataset for
    post-training quantisation calibration. Both input and output tensors
    are quantised to int8 so the model can run efficiently on mobile.

    Parameters
    ----------
    model          : keras.Model  trained (best) model
    X_train_scaled : np.ndarray  normalised training windows for calibration
    """
    print("\n[STEP 9] Exporting INT8 TFLite model ...")
    tflite_path = CONFIG["tflite_path"]
    os.makedirs(os.path.dirname(tflite_path), exist_ok=True)

    # Sample calibration windows (reproducible)
    rng = np.random.default_rng(CONFIG["seed"])
    n_cal = min(CONFIG["calibration_samples"], len(X_train_scaled))
    cal_idx = rng.choice(len(X_train_scaled), size=n_cal, replace=False)
    cal_data = X_train_scaled[cal_idx].astype(np.float32)

    def representative_data_gen():
        """Yield one sample at a time for INT8 calibration."""
        for sample in cal_data:
            # TFLite expects shape (1, window_size, n_features)
            yield [sample[np.newaxis, ...]]

    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    converter.representative_dataset = representative_data_gen
    converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
    converter.inference_input_type  = tf.int8
    converter.inference_output_type = tf.int8

    tflite_model = converter.convert()

    with open(tflite_path, "wb") as f:
        f.write(tflite_model)

    # Size comparison
    keras_size   = os.path.getsize(CONFIG["checkpoint_path"]) / 1024
    tflite_size  = len(tflite_model) / 1024
    reduction_pct = (1 - tflite_size / keras_size) * 100

    print(f"    Original Keras model : {keras_size:.1f} KB")
    print(f"    INT8 TFLite model    : {tflite_size:.1f} KB")
    print(f"    Size reduction       : {reduction_pct:.1f}%")
    print(f"    TFLite model saved to {tflite_path}")


# ==============================================================
# Orchestration — main()
# ==============================================================

def main() -> None:
    """Run the complete LSTM fatigue detection training pipeline.

    Execution order
    ---------------
    1. Download DUO-GAIT dataset
    2. Load and clean all subject CSV files
    3+4. Extract features and create overlapping windows
    6. Subject-level train / val / test split
    5. Fit StandardScaler on training data; persist scaler
    7. Build, compile, and train LSTM
    8. Evaluate on test set; save diagnostic plots
    9. Export INT8 TFLite model
    """
    # Set global random seeds for reproducibility
    tf.random.set_seed(CONFIG["seed"])
    np.random.seed(CONFIG["seed"])

    print("=" * 60)
    print("  LSTM Fatigue Detector — Training Pipeline")
    print("  Smart Insole / Gait Asymmetry Detection System")
    print("=" * 60)

    # ── Step 1: Download ────────────────────────────────────────
    dataset_root = download_dataset()

    # ── Step 2: Load and clean ──────────────────────────────────
    records = load_all_subjects(dataset_root)
    if not records:
        raise RuntimeError("No valid subject records found. Check dataset path and structure.")

    # ── Steps 3+4: Feature extraction + windowing ───────────────
    records = build_windowed_dataset(records)

    # ── Step 6: Subject-level split ─────────────────────────────
    train_recs, val_recs, test_recs = subject_split(
        records,
        CONFIG["train_ratio"],
        CONFIG["val_ratio"],
        CONFIG["seed"],
    )

    X_train, y_train = concat_split(train_recs)
    X_val,   y_val   = concat_split(val_recs)
    X_test,  y_test  = concat_split(test_recs)

    print(f"\n    Tensor shapes → train: {X_train.shape}, val: {X_val.shape}, test: {X_test.shape}")

    # ── Step 5: Normalisation ───────────────────────────────────
    X_train_s, X_val_s, X_test_s = fit_and_apply_scaler(
        X_train, X_val, X_test, CONFIG["scaler_path"]
    )

    # ── Step 7: Model build, compile, train ─────────────────────
    print("\n[STEP 7] Building model ...")
    model = build_model()
    model = compile_model(model)

    history = train_model(model, X_train_s, y_train, X_val_s, y_val)

    # Reload best weights (EarlyStopping with restore_best_weights=True already does
    # this, but loading from checkpoint makes the saved file authoritative)
    print(f"\n    Reloading best weights from {CONFIG['checkpoint_path']}")
    model = keras.models.load_model(CONFIG["checkpoint_path"])

    # ── Step 8: Evaluation ──────────────────────────────────────
    evaluate_model(model, X_test_s, y_test, history, CONFIG["plots_dir"])

    # ── Step 9: TFLite export ───────────────────────────────────
    export_tflite(model, X_train_s)

    print("\n" + "=" * 60)
    print("  Pipeline complete. Output artefacts:")
    print(f"    {CONFIG['checkpoint_path']}")
    print(f"    {CONFIG['tflite_path']}")
    print(f"    {CONFIG['scaler_path']}")
    print(f"    {CONFIG['plots_dir']}/  (loss, auc, confusion matrix, ROC)")
    print("=" * 60)


if __name__ == "__main__":
    main()
