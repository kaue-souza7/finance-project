import uuid
from datetime import date
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.expense import Expense
from app.models.planning import Planning
from app.models.user import User

REPORT = "/api/v1/expenses/report"


def _create_planning(
    db: Session, user: User, month: int, year: int = 2026
) -> Planning:
    planning = Planning(
        id=uuid.uuid4(),
        user_id=user.id,
        month=month,
        year=year,
        expected_revenue=Decimal("5000.00"),
        expected_expenses=Decimal("3000.00"),
        planned_investment=Decimal("0.00"),
    )
    db.add(planning)
    db.commit()
    return planning


def _create_category(
    db: Session, user: User, name: str, color: str, icon: str = "tag"
) -> Category:
    category = Category(
        id=uuid.uuid4(),
        user_id=user.id,
        name=name,
        color=color,
        icon=icon,
    )
    db.add(category)
    db.commit()
    return category


def _create_expense(
    db: Session,
    planning: Planning,
    category: Category | None,
    amount: str,
    description: str = "Despesa",
    due_date: date | None = None,
) -> Expense:
    expense = Expense(
        id=uuid.uuid4(),
        planning_id=planning.id,
        category_id=category.id if category else None,
        category=category.name if category else "Sem categoria",
        description=description,
        amount=Decimal(amount),
        recurrence="once",
        due_date=due_date or date(planning.year, planning.month, 10),
        paid=False,
    )
    db.add(expense)
    db.commit()
    return expense


def test_report_groups_categories_and_months_for_the_year(
    client: TestClient,
    db_session: Session,
    owner: User,
    owner_headers: dict,
):
    food = _create_category(db_session, owner, "Alimentação", "#f97316", "utensils")
    housing = _create_category(db_session, owner, "Moradia", "#6366f1", "home")

    january = _create_planning(db_session, owner, 1)
    _create_expense(db_session, january, food, "400.00")
    _create_expense(db_session, january, food, "300.00")
    _create_expense(db_session, january, housing, "600.00")

    february = _create_planning(db_session, owner, 2)
    _create_expense(db_session, february, food, "200.00")

    resp = client.get(f"{REPORT}?year=2026", headers=owner_headers)

    assert resp.status_code == 200
    data = resp.json()
    assert float(data["total"]) == 1500.0
    assert data["expense_count"] == 4
    assert data["month"] is None

    assert [c["name"] for c in data["categories"]] == ["Alimentação", "Moradia"]
    assert float(data["categories"][0]["total"]) == 900.0
    assert data["categories"][0]["count"] == 3
    assert data["categories"][0]["color"] == "#f97316"
    assert data["categories"][0]["icon"] == "utensils"
    assert data["categories"][0]["percentage"] == 60.0
    assert float(data["categories"][1]["total"]) == 600.0

    totals = {m["month"]: float(m["total"]) for m in data["monthly_totals"]}
    assert len(data["monthly_totals"]) == 12
    assert totals[1] == 1300.0
    assert totals[2] == 200.0
    assert totals[3] == 0.0


def test_report_filters_by_month(
    client: TestClient,
    db_session: Session,
    owner: User,
    owner_headers: dict,
):
    food = _create_category(db_session, owner, "Alimentação", "#f97316")
    january = _create_planning(db_session, owner, 1)
    _create_expense(db_session, january, food, "100.00")

    february = _create_planning(db_session, owner, 2)
    _create_expense(db_session, february, food, "900.00")

    resp = client.get(f"{REPORT}?year=2026&month=1", headers=owner_headers)

    assert resp.status_code == 200
    data = resp.json()
    assert data["month"] == 1
    assert float(data["total"]) == 100.0
    assert data["expense_count"] == 1
    assert data["monthly_totals"] == []


def test_report_does_not_leak_other_users_expenses(
    client: TestClient,
    db_session: Session,
    owner: User,
    owner_headers: dict,
    other_user: User,
):
    owner_plan = _create_planning(db_session, owner, 1)
    food = _create_category(db_session, owner, "Alimentação", "#f97316")
    _create_expense(db_session, owner_plan, food, "100.00")

    other_plan = _create_planning(db_session, other_user, 1)
    other_food = _create_category(db_session, other_user, "Alimentação", "#f97316")
    _create_expense(db_session, other_plan, other_food, "999.00")

    resp = client.get(f"{REPORT}?year=2026", headers=owner_headers)

    assert resp.status_code == 200
    assert float(resp.json()["total"]) == 100.0


def test_report_returns_empty_year(
    client: TestClient,
    owner_headers: dict,
):
    resp = client.get(f"{REPORT}?year=2025", headers=owner_headers)

    assert resp.status_code == 200
    data = resp.json()
    assert float(data["total"]) == 0.0
    assert data["categories"] == []
    assert data["expense_count"] == 0
    assert len(data["monthly_totals"]) == 12


def test_report_validates_period(client: TestClient, owner_headers: dict):
    assert client.get(f"{REPORT}?year=2026&month=13", headers=owner_headers).status_code == 422
    assert client.get(f"{REPORT}?year=2019", headers=owner_headers).status_code == 422
