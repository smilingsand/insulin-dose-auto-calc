from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
def health() -> dict:
    # T04 起会补充已加载的数据集及条目数
    return {"status": "ok", "datasets": {}}
