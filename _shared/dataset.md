# Dataset - Microsoft Azure Predictive Maintenance

status: download steps and cleaning notes to be completed by the ML owner

Source: Kaggle `arnabbiswas1/microsoft-azure-predictive-maintenance`. 100 machines, hourly, calendar year 2015.

## Download

1. Download the dataset from Kaggle (needs a free Kaggle login).
2. Unzip the CSVs into `data/raw/`. That folder is gitignored: never commit it.

## Files

| File | Columns | Used by |
|---|---|---|
| `PdM_telemetry.csv` | datetime, machineID, volt, rotate, pressure, vibration | `ml/` |
| `PdM_errors.csv` | datetime, machineID, errorID (error1–5) | `ml/`, `agent/` history search |
| `PdM_maint.csv` | datetime, machineID, comp (comp1–4 replaced) | `ml/`, `agent/` history search |
| `PdM_failures.csv` | datetime, machineID, failure (comp1–4) | `ml/` labels, `agent/` history search |
| `PdM_machines.csv` | machineID, model (model1–4), age | `ml/` |

## Cleaning

(ML owner: write here any cleaning, de-duplication or type fixes `ml/features.py` applies.)
