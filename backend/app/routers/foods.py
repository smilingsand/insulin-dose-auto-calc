from fastapi import APIRouter, Request

from backend.app.data_loader import FoodItem
from backend.app.deps import get_dataset, get_food
from backend.app.errors import ApiError
from backend.app.models import FoodOut, FoodSearchHit, FoodSearchResponse
from backend.app.search import (
    DEFAULT_LIMIT,
    MAX_LIMIT,
    SEARCH_TOO_MANY_RESULTS,
    TOO_MANY_MATCHES,
)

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
        "fiber_unknown_flag": item.fiber_unknown_flag,
        "nutrients": dict(item.nutrients),
    }


@router.get("/foods/search")
def search_foods(
    request: Request, dataset: str, q: str = "", limit: int = DEFAULT_LIMIT
) -> FoodSearchResponse:
    get_dataset(request, dataset)
    if not 1 <= limit <= MAX_LIMIT:
        raise ApiError("VALUE_OUT_OF_RANGE", "limit", 422)
    index = request.app.state.search_indexes[dataset]
    hits, match_count = index.search_with_count(q, limit)
    return FoodSearchResponse(
        items=[
            FoodSearchHit(**food_out(h.item), score=round(h.score, 1), match=h.match)
            for h in hits
        ],
        match_count=match_count,
        warnings=[SEARCH_TOO_MANY_RESULTS] if match_count > TOO_MANY_MATCHES else [],
    )


@router.get("/foods/{dataset}/{food_id}")
def get_food_detail(request: Request, dataset: str, food_id: str) -> FoodOut:
    return FoodOut(**food_out(get_food(get_dataset(request, dataset), food_id)))
