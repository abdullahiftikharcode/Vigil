# Vigil

An AI maintenance engineer for Pakistani factories. Vigil predicts which machine will fail, guides the floor technician to the fix in Urdu or English, and writes the work order and supervisor alert automatically.

Built for The Infinity Hack '26, AI Track.

## Architecture

See [CONTEXT.md](CONTEXT.md) for the system in one screen and [AGENTS.md](AGENTS.md) for where everything lives. The model and the app meet at one interface: [_shared/prediction-contract.md](_shared/prediction-contract.md).

## Setup

```
pip install -r requirements.txt
python ml/check.py
```

Full setup and run steps will be added as the app lands.

## Team

- Ahmad (ahmad1036): agent, dashboard, deployment
- [ML owner]: failure-prediction model
