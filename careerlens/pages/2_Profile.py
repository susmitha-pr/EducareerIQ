import streamlit as st
from database.connection import SessionLocal
from database.models import JobDomain, Student

st.set_page_config(page_title="Profile | CareerLens", layout="wide")
st.title("Student Profile Management")

student_id = st.session_state.get("student_id")
if not student_id:
    st.warning("Please sign in first.")
    st.stop()

db = SessionLocal()
try:
    student = db.query(Student).filter(Student.id == student_id).first()
    domains = db.query(JobDomain).all()
    domain_names = [d.name for d in domains]
    current_idx = next((i for i, d in enumerate(domains) if d.id == student.target_domain_id), 0)

    with st.form("profile_form"):
        name = st.text_input("Full Name", value=student.name)
        college = st.text_input("College / University", value=student.college or "")
        dept = st.text_input("Department", value=student.department or "Computer Applications")
        year = st.number_input("Year of Study", min_value=1, max_value=5, value=int(student.year or 3))
        target_name = st.selectbox("Preferred Job Domain", domain_names, index=current_idx)
        location = st.selectbox("Preferred Location", ["India", "Chennai", "Bengaluru", "Hyderabad", "Pune", "Remote"], index=0)
        if st.form_submit_button("Save Profile"):
            student.name = name.strip()
            student.college = college.strip()
            student.department = dept.strip()
            student.year = int(year)
            student.target_domain_id = domains[domain_names.index(target_name)].id
            student.location = location
            db.commit()
            st.success("Profile updated in PostgreSQL.")
finally:
    db.close()
