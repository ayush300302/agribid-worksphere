
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router


# Initialize FastAPI application
app = FastAPI(
    title="AgriBid WorkSphere API",
    description="Project Management and Team Collaboration Platform",
    version="1.0.0",
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register all API routers
app.include_router(
    api_router,
    prefix="/api/v1",
)


# Root endpoint
@app.get("/")
def root():
    return {
        "message": "Welcome to AgriBid WorkSphere API",
        "status": "running",
    }


# Health check endpoint
@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "service": "worksphere-backend",
    }
