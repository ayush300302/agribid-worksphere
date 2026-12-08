
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes.teams import router as teams_router
from app.api.routes import projects
from app.api.routes.auth import router as auth_router
from app.api.routes.users import router as users_router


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


# Register API routers
app.include_router(
    auth_router,
    prefix="/api/v1",
)

app.include_router(
    users_router,
    prefix="/api/v1",
)
app.include_router(teams_router, prefix="/api/v1")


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
app.include_router(
    projects.router,
    prefix="/api/v1",
)