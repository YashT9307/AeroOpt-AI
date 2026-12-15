from datetime import datetime, timezone
from fastapi import FastAPI

app = FastAPI(
    title="AeroOpt AI Analytics Service",
    version="0.1.0",
    description="Analytics over synthetic administrative resource data only."
)

@app.get("/health")
def health():
    return {
        "success": True,
        "service": "aeroopt-ai-service",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
