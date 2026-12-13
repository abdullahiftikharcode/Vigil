# data - hold the dataset

One job: hold the Azure Predictive Maintenance data the other folders read. No code lives here.

status: empty; ML owner downloads `raw/` and commits `sample/`

## Contents
- `raw/`: the full Kaggle CSVs, local only (gitignored). How to get them: [../_shared/dataset.md](../_shared/dataset.md).
- `sample/`: a small committed snapshot for the deployed demo: same five CSV names, the last ~7 days for all machines, under ~20 MB, with a few machines that score red.

## Check
`sample/` holds all five CSVs with the same columns as `raw/`, and `python ml/check.py` passes when pointed at them.
