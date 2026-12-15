# AeroOpt AI — Architecture

## System boundary
AeroOpt AI is an academic resource-intelligence application. It processes synthetic administrative aviation data only. It does not connect to operational military systems and does not perform combat planning, targeting, weapons allocation, or mission assignment.

## Logical architecture

```text
React + TypeScript (5173)
        |
        | HTTPS / REST JSON
        v
Express + TypeScript API (5000) ---- MongoDB
        |
        | Internal analytics requests
        v
FastAPI + Python (8000)
        |
        v
Pandas / NumPy / scikit-learn
```

## Responsibilities
- Client: presentation, navigation, form validation and API consumption.
- Express API: authentication, authorization, validation, persistence, audit and workflow orchestration.
- MongoDB: application records, ingestion history, predictions, simulations and governance records.
- FastAPI: stateless analytics and model evaluation using synthetic datasets.

## Trust boundaries
- Secrets stay in environment variables and are never committed.
- Browser storage must not contain sensitive records or long-lived refresh tokens.
- All consequential administrative changes require an authorized human workflow.
- AI output is advisory, versioned, timestamped and accompanied by limitations.
