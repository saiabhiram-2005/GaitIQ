"""
gsi_calculator.py
=================
Gait Symmetry Index (GSI) computation for the AI-Powered Smart Insole system.

This script computes per-stride and session-level GSI from paired left/right
foot biomechanical data produced by the DUO-GAIT dataset.  The same formula
and alert threshold will be replicated in the React Native mobile app.

GSI Formula
-----------
  GSI = 1 - ( |left_metric - right_metric| /
              ((left_metric + right_metric) / 2) )

  GSI = 1.0  →  perfect left/right symmetry
  GSI < 0.85 →  clinically significant asymmetry; triggers alert

Alert threshold
---------------
  ALERT_THRESHOLD = 0.85  (defined in AGENTS.md)

Three gait metrics are used per stride
---------------------------------------
  - stance_ratio    (dimensionless) — proportion of stride spent in stance
  - stride_length   (m)             — step length per stride
  - swing_time      (s)             — time foot is off the ground

Usage (Google Colab)
--------------------
  !python ml/training/gsi_calculator.py

Output artefacts
----------------
  ml/training/plots/gsi_fatigue_sample.png
  ml/training/plots/gsi_control_sample.png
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
import matplotlib
matplotlib.use("Agg")           # non-interactive backend for Colab/server
import matplotlib.pyplot as plt

# ==============================================================
# Constants
# ==============================================================
ALERT_THRESHOLD = 0.85          # GSI < 0.85 → clinically significant asymmetry
_PLOTS_DIR      = "ml/training/plots"

# DUO-GAIT conditions relevant for GSI validation
_CONDITIONS = {
    "OG_st_control": 0,   # overground single-task control  → expected higher GSI
    "OG_st_fatigue": 1,   # overground single-task fatigue  → expected lower  GSI
}

# Cleaning flags: rows where any == 1 are dropped (matches trainer conventions)
_CLEAN_FLAGS = ["is_outlier", "turning_step", "turning_interval", "interrupted"]


# ==============================================================
# FUNCTION 1 — compute_gsi
# ==============================================================

def compute_gsi(
    left_values: np.ndarray,
    right_values: np.ndarray,
) -> np.ndarray:
    """Compute the Gait Symmetry Index for each paired stride.

    GSI = 1 - ( |L - R| / ((L + R) / 2) )

    Edge cases handled
    ------------------
    - Division by zero when (L + R) == 0: GSI is set to 1.0 (treat as
      symmetric since both sides are zero, i.e. no movement detected).
    - Resulting values are clipped to [0, 1] to prevent negative GSI
      if one limb value greatly exceeds the other.

    Parameters
    ----------
    left_values  : np.ndarray  shape (n_strides,)  per-stride metric from left foot
    right_values : np.ndarray  shape (n_strides,)  per-stride metric from right foot

    Returns
    -------
    np.ndarray  shape (n_strides,)  per-stride GSI values in [0, 1]
    """
    left  = np.asarray(left_values,  dtype=np.float64)
    right = np.asarray(right_values, dtype=np.float64)

    if left.shape != right.shape:
        raise ValueError(
            f"left_values and right_values must have the same shape, "
            f"got {left.shape} vs {right.shape}"
        )

    mean = (left + right) / 2.0
    diff = np.abs(left - right)

    # Where mean == 0 treat GSI as 1.0 (both feet inactive — fully symmetric)
    with np.errstate(divide="ignore", invalid="ignore"):
        gsi = np.where(mean == 0.0, 1.0, 1.0 - diff / mean)

    # Clip to valid range [0, 1] — extreme asymmetry cannot be negative
    return np.clip(gsi, 0.0, 1.0).astype(np.float64)


# ==============================================================
# FUNCTION 2 — compute_session_gsi
# ==============================================================

def compute_session_gsi(
    left_df:  pd.DataFrame,
    right_df: pd.DataFrame,
) -> dict[str, np.ndarray]:
    """Compute per-stride GSI for three gait metrics across a full session.

    The DataFrames must already be cleaned and aligned on the same
    stride_index values (as done in lstm_fatigue_trainer.py).

    Metrics computed
    ----------------
    - stance_ratio   : stance_ratios  column (dimensionless)
    - stride_length  : stride_lengths column (m)
    - swing_time     : swing_times    column (s)

    Parameters
    ----------
    left_df  : pd.DataFrame  cleaned left-foot core_params, stride_index as index
    right_df : pd.DataFrame  cleaned right-foot core_params, stride_index as index

    Returns
    -------
    dict with keys 'stance_ratio', 'stride_length', 'swing_time',
    each mapping to a np.ndarray of per-stride GSI values
    """
    # Confirm alignment — both DataFrames must share exactly the same index
    if not left_df.index.equals(right_df.index):
        raise ValueError(
            "left_df and right_df indices are not aligned. "
            "Intersect on shared stride_index before calling this function."
        )

    gsi_dict = {
        "stance_ratio":  compute_gsi(
            left_df["stance_ratios"].values,
            right_df["stance_ratios"].values,
        ),
        "stride_length": compute_gsi(
            left_df["stride_lengths"].values,
            right_df["stride_lengths"].values,
        ),
        "swing_time":    compute_gsi(
            left_df["swing_times"].values,
            right_df["swing_times"].values,
        ),
    }

    return gsi_dict


# ==============================================================
# FUNCTION 3 — compute_composite_gsi
# ==============================================================

def compute_composite_gsi(
    gsi_dict: dict[str, np.ndarray],
) -> tuple[float, bool]:
    """Compute the composite session GSI score from the three metric arrays.

    The composite score is the mean of the mean per-stride GSI across all
    three metrics: stance_ratio, stride_length, and swing_time.

    Parameters
    ----------
    gsi_dict : dict  output of compute_session_gsi()
                     keys: 'stance_ratio', 'stride_length', 'swing_time'

    Returns
    -------
    composite : float  single composite GSI in [0, 1]
    alert     : bool   True if composite < ALERT_THRESHOLD (0.85)
    """
    required_keys = {"stance_ratio", "stride_length", "swing_time"}
    missing = required_keys - gsi_dict.keys()
    if missing:
        raise KeyError(f"gsi_dict is missing required keys: {missing}")

    metric_means = np.array([
        float(np.mean(gsi_dict["stance_ratio"])),
        float(np.mean(gsi_dict["stride_length"])),
        float(np.mean(gsi_dict["swing_time"])),
    ])

    composite = float(np.mean(metric_means))
    alert     = composite < ALERT_THRESHOLD

    return composite, alert


# ==============================================================
# FUNCTION 4 — plot_gsi_over_time
# ==============================================================

def plot_gsi_over_time(
    gsi_dict:   dict[str, np.ndarray],
    composite:  float,
    subject_id: str,
    save_path:  str,
) -> None:
    """Plot per-stride GSI for all three metrics and the composite over the session.

    Visual design follows a clean sports-analytics style:
    - Subtle grey background grid
    - Coloured lines for each metric with low alpha fill under curve
    - Bold black composite line
    - Dashed red horizontal alert threshold at 0.85
    - Legend positioned outside the plot area

    Parameters
    ----------
    gsi_dict   : dict         output of compute_session_gsi()
    composite  : float        scalar composite GSI for this session
    subject_id : str          used in plot title, e.g. 'OG_st_fatigue_sub_03'
    save_path  : str          full file path to write the PNG
    """
    n_strides   = len(next(iter(gsi_dict.values())))
    stride_idx  = np.arange(1, n_strides + 1)

    # Build composite curve (mean of three metric arrays per stride)
    composite_per_stride = np.mean(
        np.stack([gsi_dict["stance_ratio"],
                  gsi_dict["stride_length"],
                  gsi_dict["swing_time"]], axis=0),
        axis=0,
    )

    # Colour palette — sports analytics feel
    COLORS = {
        "stance_ratio":  "#3A86FF",   # blue
        "stride_length": "#FF6B6B",   # coral / red
        "swing_time":    "#8338EC",   # purple
        "composite":     "#000000",   # black (bold)
        "alert":         "#E63946",   # alert red (dashed line)
    }

    LABELS = {
        "stance_ratio":  "Stance Ratio GSI",
        "stride_length": "Stride Length GSI",
        "swing_time":    "Swing Time GSI",
    }

    fig, ax = plt.subplots(figsize=(12, 5))

    # ── Set sports-analytics style ─────────────────────────────
    fig.patch.set_facecolor("#F8F9FA")
    ax.set_facecolor("#FFFFFF")
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color("#CCCCCC")
    ax.spines["bottom"].set_color("#CCCCCC")
    ax.grid(axis="y", color="#E5E5E5", linewidth=0.8, zorder=0)
    ax.grid(axis="x", color="#F0F0F0", linewidth=0.5, zorder=0)

    # ── Plot individual metric GSI lines ────────────────────────
    for key in ("stance_ratio", "stride_length", "swing_time"):
        values = gsi_dict[key]
        color  = COLORS[key]
        ax.plot(
            stride_idx, values,
            color=color,
            linewidth=1.5,
            alpha=0.85,
            label=LABELS[key],
            zorder=2,
        )
        ax.fill_between(stride_idx, values, alpha=0.06, color=color, zorder=1)

    # ── Composite GSI (bold black) ──────────────────────────────
    ax.plot(
        stride_idx, composite_per_stride,
        color=COLORS["composite"],
        linewidth=2.8,
        label=f"Composite GSI (mean = {composite:.3f})",
        zorder=3,
    )

    # ── Alert threshold line ────────────────────────────────────
    ax.axhline(
        y=ALERT_THRESHOLD,
        color=COLORS["alert"],
        linewidth=1.6,
        linestyle="--",
        label=f"Alert threshold (GSI = {ALERT_THRESHOLD})",
        zorder=4,
    )

    # ── Shade asymmetry zone below threshold ────────────────────
    ax.axhspan(0.0, ALERT_THRESHOLD, alpha=0.04, color=COLORS["alert"], zorder=0)

    # ── Axes labels and title ────────────────────────────────────
    ax.set_xlabel("Stride Index", fontsize=11, color="#444444")
    ax.set_ylabel("Gait Symmetry Index (GSI)", fontsize=11, color="#444444")
    ax.set_title(
        f"GSI Over Session — {subject_id}",
        fontsize=14,
        fontweight="bold",
        color="#222222",
        pad=12,
    )
    ax.set_xlim(1, n_strides)
    ax.set_ylim(max(0.0, composite_per_stride.min() - 0.05), 1.02)
    ax.tick_params(colors="#555555")

    # ── Legend ──────────────────────────────────────────────────
    ax.legend(
        loc="lower right",
        fontsize=9,
        framealpha=0.9,
        edgecolor="#DDDDDD",
    )

    fig.tight_layout()
    os.makedirs(os.path.dirname(os.path.abspath(save_path)), exist_ok=True)
    fig.savefig(save_path, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  GSI plot saved to {save_path}")


# ==============================================================
# Helper — data loading (mirrors trainer conventions)
# ==============================================================

def _clean_foot_df(df: pd.DataFrame) -> pd.DataFrame:
    """Remove flagged strides and set stride_index as the DataFrame index."""
    mask  = (df[_CLEAN_FLAGS] == 0).all(axis=1)
    clean = df[mask].copy()
    clean = clean.set_index("stride_index")
    return clean


def _load_subject_pair(
    sub_dir: pathlib.Path,
    min_strides: int = 30,
) -> tuple[pd.DataFrame, pd.DataFrame] | None:
    """Load aligned left/right foot DataFrames for one subject directory.

    Returns None if data is missing or too few aligned strides remain
    after cleaning.
    """
    lp = sub_dir / "left_foot_core_params.csv"
    rp = sub_dir / "right_foot_core_params.csv"

    if not (lp.exists() and rp.exists()):
        return None

    left_df  = _clean_foot_df(pd.read_csv(lp))
    right_df = _clean_foot_df(pd.read_csv(rp))

    shared = left_df.index.intersection(right_df.index)
    if len(shared) < min_strides:
        return None

    return left_df.loc[shared], right_df.loc[shared]


# ==============================================================
# FUNCTION 5 — validate_on_dataset
# ==============================================================

def validate_on_dataset(dataset_root: pathlib.Path) -> dict[str, list[float]]:
    """Run GSI computation on all subjects in OG_st_fatigue and OG_st_control.

    This validates the GSI metric is clinically meaningful:
      Expected: fatigue condition → lower mean composite GSI than control.

    One sample GSI plot is saved per condition to ml/training/plots/.

    Parameters
    ----------
    dataset_root : pathlib.Path  root of the kagglehub DUO-GAIT download

    Returns
    -------
    dict  keys: 'OG_st_control', 'OG_st_fatigue'
          values: list of per-subject composite GSI scores
    """
    processed_dir = dataset_root / "processed"
    condition_scores: dict[str, list[float]] = {c: [] for c in _CONDITIONS}
    sample_plots_saved: dict[str, bool]      = {c: False for c in _CONDITIONS}

    os.makedirs(_PLOTS_DIR, exist_ok=True)

    for condition in _CONDITIONS:
        cond_dir = processed_dir / condition
        if not cond_dir.exists():
            print(f"  WARNING: condition folder not found — {cond_dir}")
            continue

        print(f"\n  Processing condition: {condition}")
        subject_dirs = sorted(cond_dir.iterdir())

        for sub_dir in subject_dirs:
            if not sub_dir.is_dir():
                continue

            pair = _load_subject_pair(sub_dir)
            if pair is None:
                print(f"    SKIP: {sub_dir.name} (missing data or too few strides)")
                continue

            left_df, right_df = pair
            subject_id = f"{condition}_{sub_dir.name}"

            try:
                gsi_dict            = compute_session_gsi(left_df, right_df)
                composite, alert    = compute_composite_gsi(gsi_dict)
                condition_scores[condition].append(composite)

                alert_str = "⚠ ALERT" if alert else "OK"
                print(
                    f"    {subject_id:<45s}  "
                    f"composite_GSI={composite:.4f}  [{alert_str}]"
                )

                # Save one sample plot per condition
                if not sample_plots_saved[condition]:
                    plot_filename = f"gsi_{condition}_sample.png"
                    plot_path     = os.path.join(_PLOTS_DIR, plot_filename)
                    plot_gsi_over_time(gsi_dict, composite, subject_id, plot_path)
                    sample_plots_saved[condition] = True

            except Exception as exc:
                print(f"    ERROR processing {subject_id}: {exc}")

    # ── Summary statistics ──────────────────────────────────────
    print("\n  ─── Mean Composite GSI per Condition ────────────────────")
    for condition, scores in condition_scores.items():
        if scores:
            mean_gsi  = np.mean(scores)
            std_gsi   = np.std(scores)
            n_below   = sum(s < ALERT_THRESHOLD for s in scores)
            print(
                f"  {condition:<25s}  "
                f"n={len(scores):3d}  "
                f"mean GSI={mean_gsi:.4f} ± {std_gsi:.4f}  "
                f"alerts={n_below}/{len(scores)}"
            )
        else:
            print(f"  {condition:<25s}  no valid subjects found")
    print("  ─────────────────────────────────────────────────────────")

    # Clinical validation check
    ctrl_scores = condition_scores.get("OG_st_control", [])
    fat_scores  = condition_scores.get("OG_st_fatigue",  [])
    if ctrl_scores and fat_scores:
        mean_ctrl = np.mean(ctrl_scores)
        mean_fat  = np.mean(fat_scores)
        if mean_fat < mean_ctrl:
            print(
                f"\n  ✓ VALIDATION PASSED: fatigue GSI ({mean_fat:.4f}) < "
                f"control GSI ({mean_ctrl:.4f}) — metric is clinically meaningful."
            )
        else:
            print(
                f"\n  ✗ VALIDATION WARNING: fatigue GSI ({mean_fat:.4f}) ≥ "
                f"control GSI ({mean_ctrl:.4f}) — check data or GSI implementation."
            )

    return condition_scores


# ==============================================================
# FUNCTION 6 — main
# ==============================================================

def main() -> None:
    """Download DUO-GAIT, run GSI validation, print summary statistics.

    Steps
    -----
    1. Download dataset via kagglehub (uses cache if already downloaded)
    2. Run validate_on_dataset() across all OG_st subjects
    3. Print global summary statistics
    """
    print("=" * 60)
    print("  GSI Calculator — Gait Symmetry Index Validation")
    print("  Smart Insole / Gait Asymmetry Detection System")
    print("=" * 60)

    print("\n[STEP 1] Downloading / locating DUO-GAIT dataset ...")
    import kagglehub
    dataset_root = pathlib.Path(kagglehub.dataset_download("abhinavneelam/duo-gait"))
    print(f"  Dataset root: {dataset_root}")

    processed_dir = dataset_root / "processed"
    if not processed_dir.exists():
        raise FileNotFoundError(
            f"Expected 'processed/' subdirectory inside {dataset_root}. "
            "Check the kagglehub download path."
        )

    print("\n[STEP 2] Running GSI validation on OG_st conditions ...")
    condition_scores = validate_on_dataset(dataset_root)

    # ── Global summary ──────────────────────────────────────────
    all_scores = [s for scores in condition_scores.values() for s in scores]
    if all_scores:
        print("\n  ─── Global Summary ──────────────────────────────────────")
        print(f"  Total subjects processed : {len(all_scores)}")
        print(f"  Overall mean GSI         : {np.mean(all_scores):.4f}")
        print(f"  Overall std  GSI         : {np.std(all_scores):.4f}")
        print(f"  Min GSI                  : {np.min(all_scores):.4f}")
        print(f"  Max GSI                  : {np.max(all_scores):.4f}")
        n_alerts = sum(s < ALERT_THRESHOLD for s in all_scores)
        print(f"  Subjects with GSI < {ALERT_THRESHOLD} : {n_alerts}/{len(all_scores)}")
        print("  ─────────────────────────────────────────────────────────")

    print("\n" + "=" * 60)
    print("  GSI validation complete. Artefacts saved:")
    print(f"    {_PLOTS_DIR}/gsi_OG_st_control_sample.png")
    print(f"    {_PLOTS_DIR}/gsi_OG_st_fatigue_sample.png")
    print("=" * 60)


if __name__ == "__main__":
    main()
