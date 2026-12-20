from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError

from backend.app import config
from backend.app.data_loader import load_all
from backend.app.errors import ApiError, api_error_handler, validation_error_handler
from backend.app.routers import barcode, calculate, datasets, foods, health, recognize
from backend.app.search import build_indexes


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.datasets = load_all(config.DATASETS)
    app.state.search_indexes = build_indexes(app.state.datasets)
    yield


app = FastAPI(title="Mealtime Insulin Dose", lifespan=lifespan)
app.add_exception_handler(ApiError, api_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
for module in (health, datasets, foods, calculate, barcode, recognize):
    app.include_router(module.router, prefix="/api")
