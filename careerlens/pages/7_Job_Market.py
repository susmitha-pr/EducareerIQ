import streamlit as st
from database.connection import SessionLocal
from database.models import JobDomain, Student, StudentSkill
from services.job_market import fetch_job_market_data

st.set_page_config(page_title="Job Market | CareerLens", layout="wide")
st.title("Live Job Market Insights")

student_id = st.session_state.get("student_id")
if not student_id:
    st.warning("Please sign in first.")
    st.stop()

db = SessionLocal()
try:
    student = db.query(Student).filter(Student.id == student_id).first()
    domains = db.query(JobDomain).all()
    dom_name = st.selectbox("Job Domain", [d.name for d in domains])
    loc = st.selectbox("Location", ["India", "Chennai", "Bengaluru", "Hyderabad", "Pune", "Remote"])
    domain = next(d for d in domains if d.name == dom_name)
    stu_names = [s.skill.name for s in db.query(StudentSkill).filter(StudentSkill.student_id == student_id).all()]
    market = fetch_job_market_data(db, domain.id, domain.name, loc, stu_names)

    if not market["is_live"]:
        st.warning(market["status"])
    st.metric("Total Openings", market["total_openings"])
    st.caption(f"Last updated: {market['fetched_at']}")
    st.table(market["listings"])
finally:
    db.close()
