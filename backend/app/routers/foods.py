from fastapi import APIRouter, Request

from backend.app.data_loader import FoodItem
from backend.app.deps import get_dataset, get_food
from backend.app.errors import ApiError
from backend.app.models import FoodOut, FoodSearchHit
from backend.app.search import DEFAULT_LIMIT, MAX_LIMIT

router = APIRouter()


def food_out(item: FoodItem) -> dict:
    return {
        "id": item.id,
        "name_en": item.name_en,
        "name_zh": item.name_zh,
        "category": item.category,
        "aliases": list(item.aliases),
        "carb_per_100g": item.carb_per_100g,
        "sugar_alcohol_flag": item.sugar_alcohol_flag,
        "nutrients": dict(item.nutrients),
    }


@router.get("/foods/search")
def search_foods(
    request: Request, dataset: str, q: str = "", limit: int = DEFAULT_LIMIT
) -> list[FoodSearchHit]:
    get_dataset(request, dataset)
    if not 1 <= limit <= MAX_LIMIT:
        raise ApiError("VALUE_OUT_OF_RANGE", "limit", 422)
    index = request.app.state.search_indexes[dataset]
    return [
        FoodSearchHit(**food_out(hit.item), score=round(hit.score, 1), match=hit.match)
        for hit in index.search(q, limit)
    ]


@router.get("/foods/{dataset}/{food_id}")
def get_food_detail(request: Request, dataset: str, food_id: str) -> FoodOut:
    return FoodOut(**food_out(get_food(get_dataset(request, dataset), food_id)))
