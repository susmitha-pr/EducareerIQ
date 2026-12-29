import bcrypt
from sqlalchemy.orm import Session
from database.models import Student


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def register_student(
    db: Session,
    name: str,
    email: str,
    password: str,
    college: str = "",
    department: str = "Computer Applications",
    year: int = 3,
    target_domain_id: int | None = None,
    location: str = "India",
) -> Student:
    existing = db.query(Student).filter(Student.email == email.strip().lower()).first()
    if existing:
        raise ValueError("An account with this email already exists.")
    student = Student(
        name=name.strip(),
        email=email.strip().lower(),
        password_hash=hash_password(password),
        college=college.strip(),
        department=department.strip(),
        year=year,
        target_domain_id=target_domain_id,
        location=location,
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    return student


def authenticate_student(db: Session, email: str, password: str) -> Student | None:
    student = db.query(Student).filter(Student.email == email.strip().lower()).first()
    if not student:
        return None
    if not verify_password(password, student.password_hash):
        return None
    return student
