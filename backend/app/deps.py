from fastapi import Request

from backend.app.data_loader import FoodDataset
from backend.app.errors import ApiError


def get_dataset(request: Request, dataset_id: str, field: str = "dataset") -> FoodDataset:
    ds = request.app.state.datasets.get(dataset_id)
    if ds is None:
        raise ApiError("DATASET_NOT_FOUND", field, 404)
    return ds
