# Dataset: Microsoft Azure Predictive Maintenance

**Kaggle:** `arnabbiswas1/microsoft-azure-predictive-maintenance`

## Download steps

1. Install the Kaggle CLI (`pip install kaggle`) and place your `kaggle.json` API token in `~/.kaggle/kaggle.json` (or `%USERPROFILE%\.kaggle\kaggle.json` on Windows).
2. Download and unzip into `data/raw/`:
   ```bash
   kaggle datasets download -d arnabbiswas1/microsoft-azure-predictive-maintenance -p data/raw --unzip
   ```

## Files in `data/raw/`

| File | Columns | Usage |
|---|---|---|
| `PdM_telemetry.csv` | `datetime`, `machineID`, `volt`, `rotate`, `pressure`, `vibration` (hourly) | ML features & scoring |
| `PdM_errors.csv` | `datetime`, `machineID`, `errorID` (`error1`–`error5`) | ML features & history search |
| `PdM_maint.csv` | `datetime`, `machineID`, `comp` (`comp1`–`comp4` replaced) | History search |
| `PdM_failures.csv` | `datetime`, `machineID`, `failure` (`comp1`–`comp4`) | Training labels (24h failure horizon) |
| `PdM_machines.csv` | `machineID`, `model`, `age` | Machine metadata |

## Cleaning & Preprocessing

- Parse `datetime` as `pd.Timestamp` and sort by `machineID`, `datetime`.
- Missing values in sensor readings (if any) are forward-filled per machine, then back-filled, then filled with column medians.
- Unseen `machineID`s at inference time fall back to global sensor medians and zero error counts.
