"""Uvicorn entrypoint for FounderOps AI Phase 1 backend."""
from founderops.api.app import app

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
