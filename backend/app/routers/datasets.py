from fastapi import APIRouter, Request

from backend.app.deps import get_dataset

router = APIRouter()


@router.get("/datasets")
def list_datasets(request: Request) -> list[dict]:
    return [
        {"id": did, "item_count": len(ds.items)}
        for did, ds in request.app.state.datasets.items()
    ]


@router.get("/datasets/{dataset_id}")
def get_dataset_info(request: Request, dataset_id: str) -> dict:
    ds = get_dataset(request, dataset_id)
    return {"id": ds.id, "item_count": len(ds.items)}
