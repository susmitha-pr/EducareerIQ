import streamlit as st
from database.connection import SessionLocal
from database.models import JobDomain, RequiredSkill, Student, StudentSkill
from services.gap_analyzer import analyze_skill_gap
from utils.charts import gap_doughnut_chart, readiness_gauge_chart, skill_radar_chart

st.set_page_config(page_title="Dashboard | CareerLens", layout="wide")
st.title("Career Readiness Dashboard")

student_id = st.session_state.get("student_id")
if not student_id:
    st.warning("Please sign in on the main CareerLens page first.")
    st.stop()

db = SessionLocal()
try:
    student = db.query(Student).filter(Student.id == student_id).first()
    domain = db.query(JobDomain).filter(JobDomain.id == student.target_domain_id).first() or db.query(JobDomain).first()
    reqs = db.query(RequiredSkill).filter(RequiredSkill.domain_id == domain.id).all()
    stu_skills = db.query(StudentSkill).filter(StudentSkill.student_id == student.id).all()
    stu_map = {s.skill_id: {"proficiency": s.proficiency, "source": s.source} for s in stu_skills}

    gap = analyze_skill_gap(reqs, stu_map)
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Skills Found", len(stu_skills))
    c2.metric("Skills Matched", f"{len(gap['possessed'])}/{len(reqs)}")
    c3.metric("Gaps", len(gap["missing"]) + len(gap["improve"]))
    c4.metric("Career Readiness", f"{gap['readiness_pct']}% ({gap['readiness_label']})")

    g1, g2, g3 = st.columns(3)
    with g1:
        st.plotly_chart(readiness_gauge_chart(gap["readiness_pct"], gap["readiness_label"]), use_container_width=True)
    with g2:
        st.plotly_chart(skill_radar_chart(gap["possessed"] + gap["improve"] + gap["missing"]), use_container_width=True)
    with g3:
        st.plotly_chart(gap_doughnut_chart(len(gap["possessed"]), len(gap["improve"]), len(gap["missing"])), use_container_width=True)
finally:
    db.close()
