import streamlit as st
from database.connection import SessionLocal
from database.models import JobDomain, RequiredSkill, Student, StudentSkill
from services.gap_analyzer import analyze_skill_gap
from services.recommender import build_recommendations

st.set_page_config(page_title="Recommendations | CareerLens", layout="wide")
st.title("Personalized Learning Recommendations")

student_id = st.session_state.get("student_id")
if not student_id:
    st.warning("Please sign in first.")
    st.stop()

db = SessionLocal()
try:
    student = db.query(Student).filter(Student.id == student_id).first()
    domain = db.query(JobDomain).filter(JobDomain.id == student.target_domain_id).first() or db.query(JobDomain).first()
    reqs = db.query(RequiredSkill).filter(RequiredSkill.domain_id == domain.id).all()
    stu_skills = db.query(StudentSkill).filter(StudentSkill.student_id == student_id).all()
    stu_map = {s.skill_id: {"proficiency": s.proficiency, "source": s.source} for s in stu_skills}
    gap = analyze_skill_gap(reqs, stu_map)
    for rec in build_recommendations(gap):
        with st.expander(f"#{rec['rank']} {rec['week']} — {rec['skill']} ({rec['priority']} Priority)"):
            st.write(rec["reason"])
            st.write(f"Estimated effort: {rec['estimated_hours']} hours")
            st.write(f"Project idea: {rec['project_idea']}")
            st.markdown(f"[{rec['resource_title']}]({rec['resource_url']})")
finally:
    db.close()
