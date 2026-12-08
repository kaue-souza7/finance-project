from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.schemas.auth import UserResponse
from app.schemas.expense import (
    ExpenseCategoryReportResponse,
    ExpenseCreate,
    ExpenseResponse,
    ExpenseUpdate,
)
from app.services.expense_service import ExpenseService

router = APIRouter(prefix="/expenses", tags=["expenses"])


@router.get("/", response_model=list[ExpenseResponse])
def list_expenses(
    planning_id: str = Query(...),
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = ExpenseService(db)
    return service.list_by_planning(planning_id, str(current_user.id))


@router.get("/report", response_model=ExpenseCategoryReportResponse)
def get_expense_category_report(
    year: int = Query(..., ge=2020, le=2100),
    month: int | None = Query(None, ge=1, le=12),
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = ExpenseService(db)
    return service.get_category_report(str(current_user.id), year, month)


@router.post("/", response_model=ExpenseResponse, status_code=201)
def create_expense(
    data: ExpenseCreate,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = ExpenseService(db)
    return service.create(data, str(current_user.id))


@router.put("/{expense_id}", response_model=ExpenseResponse)
def update_expense(
    expense_id: str,
    data: ExpenseUpdate,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = ExpenseService(db)
    return service.update(expense_id, data, str(current_user.id))


@router.post(
    "/copy-from/{target_month}/{target_year}",
    response_model=list[ExpenseResponse],
    status_code=201,
)
def copy_expenses_from_previous(
    target_month: int,
    target_year: int,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = ExpenseService(db)
    return service.copy_from_previous(
        str(current_user.id), target_month, target_year
    )


@router.delete("/{expense_id}", status_code=204)
def delete_expense(
    expense_id: str,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = ExpenseService(db)
    service.delete(expense_id, str(current_user.id))
