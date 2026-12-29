from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

WEIGHT_SCORE = {"High": 3, "Medium": 2, "Low": 1}


def readiness_label(pct: float) -> str:
    if pct >= 80:
        return "Job Ready"
    if pct >= 60:
        return "Almost Ready"
    if pct >= 40:
        return "Developing"
    return "Beginner"


def compute_tfidf_match(student_skills: list[str], target_text: str) -> float:
    if not student_skills or not target_text.strip():
        return 0.0
    vec = TfidfVectorizer(stop_words="english")
    matrix = vec.fit_transform([" ".join(student_skills), target_text])
    return round(float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0]) * 100, 2)


def analyze_skill_gap(required_rows: list, student_skill_map: dict[int, dict], trending_skills: set[str] | None = None) -> dict:
    trending = trending_skills or set()
    possessed, improve, missing = [], [], []
    weighted_sum, total_weight = 0.0, 0.0

    for req in required_rows:
        sk = req.skill
        stu = student_skill_map.get(sk.id)
        prof = stu["proficiency"] if stu else 0
        base_w = WEIGHT_SCORE.get(req.importance_weight, 2)
        eff_w = base_w + (1 if sk.name in trending else 0)
        total_weight += eff_w

        entry = {
            "skill_id": sk.id,
            "skill": sk.name,
            "category": sk.category,
            "current": prof,
            "required": req.required_level,
            "gap": max(0, req.required_level - prof),
            "weight": req.importance_weight,
            "trending": sk.name in trending,
            "sources": stu["source"] if stu else "",
        }
        if prof == 0:
            missing.append(entry)
        elif prof >= req.required_level:
            possessed.append(entry)
            weighted_sum += eff_w * 1.0
        else:
            improve.append(entry)
            weighted_sum += eff_w * 0.5

    readiness_pct = round((weighted_sum / total_weight) * 100, 1) if total_weight else 0.0
    match_pct = round((len(possessed) / max(1, len(required_rows))) * 100, 1)
    return {
        "readiness_pct": readiness_pct,
        "readiness_label": readiness_label(readiness_pct),
        "match_pct": match_pct,
        "possessed": possessed,
        "improve": improve,
        "missing": missing,
    }
