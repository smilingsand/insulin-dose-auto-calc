from fastapi import APIRouter, Request

router = APIRouter()


@router.get("/health")
def health(request: Request) -> dict:
    return {
        "status": "ok",
        "datasets": {did: len(ds.items) for did, ds in request.app.state.datasets.items()},
    }
