from fastapi import Request

from backend.app.data_loader import FoodDataset, FoodItem
from backend.app.errors import ApiError


def get_dataset(request: Request, dataset_id: str, field: str = "dataset") -> FoodDataset:
    ds = request.app.state.datasets.get(dataset_id)
    if ds is None:
        raise ApiError("DATASET_NOT_FOUND", field, 404)
    return ds


def get_food(dataset: FoodDataset, food_id: str, field: str = "id") -> FoodItem:
    item = dataset.by_id.get(food_id)
    if item is None:
        raise ApiError("FOOD_NOT_FOUND", field, 404)
    return item
