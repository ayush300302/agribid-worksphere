from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.search import GlobalSearchResponse
from app.services.search import global_search


router = APIRouter(
    prefix="/search",
    tags=["Global Search"],
)


@router.get("/", response_model=GlobalSearchResponse)
def global_search_endpoint(
    q: str = Query(min_length=1, max_length=150),
    limit: int = Query(default=8, ge=1, le=25),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return global_search(
        db=db,
        current_user=current_user,
        query_text=q,
        limit=limit,
    )
