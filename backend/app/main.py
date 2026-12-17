from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend.app import config
from backend.app.data_loader import load_all
from backend.app.errors import ApiError, api_error_handler
from backend.app.routers import datasets, health


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.datasets = load_all(config.DATASETS)
    yield


app = FastAPI(title="Mealtime Insulin Dose", lifespan=lifespan)
app.add_exception_handler(ApiError, api_error_handler)
app.include_router(health.router, prefix="/api")
app.include_router(datasets.router, prefix="/api")
