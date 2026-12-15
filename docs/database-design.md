# Database design

| Collection | Purpose |
|---|---|
| users | Accounts, roles, account status and token hashes |
| aircraftrecords | Synthetic administrative aircraft/resource status |
| crewrecords | Synthetic personnel availability indicators |
| maintenancerecords | Administrative maintenance history and workload |
| inventoryrecords | General equipment inventory and thresholds |
| datasources | Registered import and simulated sources |
| ingestionjobs | Import execution history and row outcomes |
| dataqualityreports | Quality dimensions, score and issue list |
| predictions | Versioned AI output, explanation and limitations |
| modelversions | Model metadata and evaluation metrics |
| simulations | Baseline, hypothetical inputs and results |
| notifications | Alerts and acknowledgement state |
| auditlogs | Append-oriented security and governance events |
| approvalrecords | Human review of consequential changes |

Mongoose model names are mapped to MongoDB collection names by Mongoose pluralization. Production hardening will explicitly lock collection names and add migrations/index review.
