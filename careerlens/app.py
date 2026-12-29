from pathlib import Path
import streamlit as st
from database.connection import SessionLocal
from database.models import JobDomain
from services.auth import authenticate_student, register_student
from utils.validators import validate_email, validate_password

st.set_page_config(
    page_title="CareerLens — Student Skill Gap & Career Readiness Analytics",
    page_icon="🎯",
    layout="wide",
)

css_path = Path(__file__).parent / "utils" / "styles.css"
if css_path.exists():
    st.markdown(f"<style>{css_path.read_text()}</style>", unsafe_allow_html=True)

st.title("CareerLens — Student Skill Gap & Career Readiness Analytics")
st.caption("Assess your skills across Resume, GitHub & LinkedIn against live job market demand.")

db = SessionLocal()
try:
    domains = db.query(JobDomain).order_by(JobDomain.id).all()
    if "student_id" not in st.session_state:
        tab_login, tab_register = st.tabs(["Student Login", "Create Account"])
        with tab_login:
            with st.form("login_form"):
                email = st.text_input("Email")
                password = st.text_input("Password", type="password")
                submitted = st.form_submit_button("Sign In")
                if submitted:
                    student = authenticate_student(db, email, password)
                    if student:
                        st.session_state["student_id"] = student.id
                        st.session_state["student_name"] = student.name
                        st.rerun()
                    else:
                        st.error("Invalid email or password.")

        with tab_register:
            with st.form("register_form"):
                name = st.text_input("Full Name")
                reg_email = st.text_input("College / Personal Email")
                reg_pw = st.text_input("Password (min 8 characters)", type="password")
                college = st.text_input("College / University")
                domain_map = {d.name: d.id for d in domains}
                selected_domain = st.selectbox("Target Career Domain", list(domain_map.keys())) if domains else None
                location = st.selectbox("Preferred Location", ["India", "Chennai", "Bengaluru", "Hyderabad", "Pune", "Remote"])
                reg_btn = st.form_submit_button("Register")
                if reg_btn:
                    if not validate_email(reg_email):
                        st.error("Please enter a valid email address.")
                    else:
                        ok, msg = validate_password(reg_pw)
                        if not ok:
                            st.error(msg)
                        else:
                            try:
                                stu = register_student(
                                    db,
                                    name=name,
                                    email=reg_email,
                                    password=reg_pw,
                                    college=college,
                                    target_domain_id=domain_map.get(selected_domain) if selected_domain else None,
                                    location=location,
                                )
                                st.session_state["student_id"] = stu.id
                                st.session_state["student_name"] = stu.name
                                st.success("Account created! Navigate using the sidebar.")
                                st.rerun()
                            except ValueError as err:
                                st.error(str(err))
    else:
        st.sidebar.success(f"Signed in as {st.session_state.get('student_name', 'Student')}")
        if st.sidebar.button("Sign Out"):
            st.session_state.clear()
            st.rerun()
        st.info("Use the sidebar pages to manage your Profile, Upload Resume, analyze Skill Gaps, explore Job Market Insights, and track Progress.")
finally:
    db.close()
