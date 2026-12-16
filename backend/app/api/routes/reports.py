from datetime import date

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.reports import ReportsOverviewResponse
from app.services.reports import export_reports_csv, get_reports_overview


router = APIRouter(
    prefix="/reports",
    tags=["Reports"],
)


@router.get("/overview", response_model=ReportsOverviewResponse)
def reports_overview(
    project_id: int | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_reports_overview(
        db=db,
        current_user=current_user,
        project_id=project_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/export")
def reports_export_csv(
    project_id: int | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    csv_content = export_reports_csv(
        db=db,
        current_user=current_user,
        project_id=project_id,
        start_date=start_date,
        end_date=end_date,
    )
    return Response(
        content=csv_content,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="worksphere-report.csv"'
        },
    )
