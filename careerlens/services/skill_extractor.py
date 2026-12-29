import re
from sqlalchemy.orm import Session
from database.models import Skill, StudentSkill


def extract_and_normalize_skills(text: str, catalog_skills: list[Skill]) -> list[dict]:
    lower = text.lower()
    found = []
    for sk in catalog_skills:
        mentions = 0
        for alias in sk.aliases or [sk.name.lower()]:
            pattern = rf"(?<![a-z0-9_]){re.escape(alias.lower())}(?![a-z0-9_])"
            mentions += len(re.findall(pattern, lower))
        if mentions > 0:
            prof = min(92, 50 + mentions * 6)
            found.append({"skill_id": sk.id, "name": sk.name, "proficiency": prof})
    return found


def merge_student_skills(db: Session, student_id: int, skill_entries: list[dict], source_tag: str):
    for entry in skill_entries:
        existing = (
            db.query(StudentSkill)
            .filter(StudentSkill.student_id == student_id, StudentSkill.skill_id == entry["skill_id"])
            .first()
        )
        if existing:
            sources = set(existing.source.split(",")) if existing.source else set()
            sources.add(source_tag)
            existing.source = ",".join(sorted(sources))
            existing.proficiency = max(existing.proficiency, entry["proficiency"])
            existing.confidence = min(98, 55 + len(sources) * 14)
        else:
            db.add(
                StudentSkill(
                    student_id=student_id,
                    skill_id=entry["skill_id"],
                    proficiency=entry["proficiency"],
                    source=source_tag,
                    confidence=69,
                )
            )
    db.commit()
