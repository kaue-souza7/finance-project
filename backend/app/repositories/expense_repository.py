import uuid

from sqlalchemy.orm import Session, joinedload

from app.models.expense import Expense
from app.models.planning import Planning
from app.schemas.expense import ExpenseCreate, ExpenseUpdate


class ExpenseRepository:
    @staticmethod
    def list_by_planning(db: Session, planning_id: uuid.UUID) -> list[Expense]:
        return (
            db.query(Expense)
            .filter(Expense.planning_id == planning_id)
            .order_by(Expense.due_date.asc())
            .all()
        )

    @staticmethod
    def list_by_user_period(
        db: Session,
        user_id: uuid.UUID,
        year: int,
        month: int | None = None,
    ) -> list[Expense]:
        query = (
            db.query(Expense)
            .join(Planning, Expense.planning_id == Planning.id)
            .options(joinedload(Expense.planning))
            .filter(Planning.user_id == user_id, Planning.year == year)
        )
        if month is not None:
            query = query.filter(Planning.month == month)
        return query.order_by(Expense.due_date.asc()).all()

    @staticmethod
    def get_by_id(db: Session, expense_id: uuid.UUID) -> Expense | None:
        return db.query(Expense).filter(Expense.id == expense_id).first()

    @staticmethod
    def create(db: Session, data: ExpenseCreate) -> Expense:
        expense = Expense(
            planning_id=uuid.UUID(data.planning_id),
            category_id=uuid.UUID(data.category_id) if data.category_id else None,
            category=data.category,
            description=data.description,
            amount=data.amount,
            recurrence=data.recurrence,
            due_date=data.due_date,
            paid=data.paid,
        )
        db.add(expense)
        db.flush()
        db.refresh(expense)
        return expense

    @staticmethod
    def update(db: Session, expense: Expense, data: ExpenseUpdate) -> Expense:
        update_data = data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(expense, key, value)
        db.flush()
        db.refresh(expense)
        return expense

    @staticmethod
    def delete(db: Session, expense: Expense) -> None:
        db.delete(expense)
        db.flush()

    @staticmethod
    def bulk_create(db: Session, expenses_data: list[dict]) -> list[Expense]:
        expenses = [Expense(**data) for data in expenses_data]
        db.add_all(expenses)
        db.flush()
        for expense in expenses:
            db.refresh(expense)
        return expenses
