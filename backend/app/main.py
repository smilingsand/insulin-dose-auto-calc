from fastapi import FastAPI

from backend.app.routers import health

app = FastAPI(title="Mealtime Insulin Dose")
app.include_router(health.router, prefix="/api")
