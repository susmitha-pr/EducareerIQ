import json
import os
from pathlib import Path
import bcrypt
from database.connection import SessionLocal, engine, Base
from database.models import JobDomain, RequiredSkill, Skill, Student, StudentSkill

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        skills_data = json.loads((DATA_DIR / "skills_catalogue.json").read_text(encoding="utf-8"))
        domains_data = json.loads((DATA_DIR / "domain_requirements.json").read_text(encoding="utf-8"))

        skill_map = {}
        for item in skills_data:
            existing = db.query(Skill).filter(Skill.name == item["name"]).first()
            if not existing:
                existing = Skill(
                    name=item["name"],
                    category=item["category"],
                    aliases=item["aliases"],
                )
                db.add(existing)
                db.flush()
            skill_map[item["name"]] = existing

        domain_map = {}
        for domain_name, cfg in domains_data.items():
            dom = db.query(JobDomain).filter(JobDomain.name == domain_name).first()
            if not dom:
                dom = JobDomain(name=domain_name, description=cfg["description"])
                db.add(dom)
                db.flush()
            domain_map[domain_name] = dom

            for req in cfg["requirements"]:
                skill_obj = skill_map.get(req["skill"])
                if not skill_obj:
                    continue
                exists_req = (
                    db.query(RequiredSkill)
                    .filter(RequiredSkill.domain_id == dom.id, RequiredSkill.skill_id == skill_obj.id)
                    .first()
                )
                if not exists_req:
                    db.add(
                        RequiredSkill(
                            domain_id=dom.id,
                            skill_id=skill_obj.id,
                            importance_weight=req["weight"],
                            required_level=req["level"],
                        )
                    )

        demo_pw = os.getenv("DEMO_STUDENT_PASSWORD", "CareerLens@2026")
        pw_hash = bcrypt.hashpw(demo_pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

        demo_students = [
            ("Aarav Sharma", "aarav.bca@careerlens.edu", "Christ University", "BCA", 3, "Data Analyst", "Bengaluru"),
            ("Priya Nair", "priya.bca@careerlens.edu", "Loyola College", "BCA", 3, "Web Developer", "Chennai"),
        ]
        for name, email, college, dept, yr, target, loc in demo_students:
            stu = db.query(Student).filter(Student.email == email).first()
            if not stu:
                stu = Student(
                    name=name,
                    email=email,
                    password_hash=pw_hash,
                    college=college,
                    department=dept,
                    year=yr,
                    target_domain_id=domain_map[target].id,
                    location=loc,
                )
                db.add(stu)
                db.flush()
                for sk_name, prof in [("Python", 78), ("SQL", 74), ("Pandas", 72), ("Git & GitHub", 70)]:
                    if sk_name in skill_map:
                        db.add(
                            StudentSkill(
                                student_id=stu.id,
                                skill_id=skill_map[sk_name].id,
                                proficiency=prof,
                                source="resume",
                                confidence=75,
                            )
                        )

        db.commit()
        print("CareerLens PostgreSQL database seeded successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
