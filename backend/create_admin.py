
from getpass import getpass

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.user import User
from app.models.role import Role
from app.core.security import hash_password


def create_admin():
    db = SessionLocal()

    try:
        print("\n=== WorkSphere Admin Account Creation ===")

        full_name = input("Enter Admin full name: ").strip()
        email = input("Enter Admin email: ").strip().lower()
        password = getpass("Enter Admin password: ")
        confirm_password = getpass("Confirm Admin password: ")

        if not full_name or not email:
            raise ValueError("Name and email are required.")

        if len(password) < 8:
            raise ValueError("Password must contain at least 8 characters.")

        if password != confirm_password:
            raise ValueError("Passwords do not match.")

        existing_user = db.scalar(
            select(User).where(User.email == email)
        )

        if existing_user:
            raise ValueError(
                "This email already exists. Choose another email."
            )

        admin_role = db.scalar(
            select(Role).where(Role.name == "Admin")
        )

        if admin_role is None:
            raise ValueError("Admin role does not exist in the database.")

        admin = User(
            full_name=full_name,
            email=email,
            hashed_password=hash_password(password),
            role_id=admin_role.id,
            is_active=True,
        )

        db.add(admin)
        db.commit()
        db.refresh(admin)

        print("\nAdmin account created successfully!")
        print(f"User ID: {admin.id}")
        print(f"Name: {admin.full_name}")
        print(f"Email: {admin.email}")
        print(f"Role: {admin.role.name}")
        print(f"Active: {admin.is_active}")

    except Exception as error:
        db.rollback()
        print(f"\nError: {error}")

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
