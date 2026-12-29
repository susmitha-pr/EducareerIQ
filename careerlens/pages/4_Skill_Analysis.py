import streamlit as st
from database.connection import SessionLocal
from database.models import Skill, StudentSkill
from services.skill_extractor import merge_student_skills

st.set_page_config(page_title="Skill Analysis | CareerLens", layout="wide")
st.title("Skill Analysis & Manual Entry")

student_id = st.session_state.get("student_id")
if not student_id:
    st.warning("Please sign in first.")
    st.stop()

db = SessionLocal()
try:
    catalog = db.query(Skill).order_by(Skill.name).all()
    selected_names = st.multiselect("Select skills from catalogue", [s.name for s in catalog])
    prof = st.slider("Proficiency (%)", 10, 100, 65, 5)
    if st.button("Add Selected Skills") and selected_names:
        entries = [{"skill_id": s.id, "name": s.name, "proficiency": prof} for s in catalog if s.name in selected_names]
        merge_student_skills(db, student_id, entries, "manual")
        st.success("Skills saved.")

    my_skills = db.query(StudentSkill).filter(StudentSkill.student_id == student_id).all()
    if my_skills:
        st.table([{"Skill": s.skill.name, "Category": s.skill.category, "Proficiency": f"{s.proficiency}%", "Sources": s.source, "Confidence": f"{s.confidence}%"} for s in my_skills])
finally:
    db.close()
