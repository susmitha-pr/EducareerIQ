WEIGHT_ORDER = {"High": 3, "Medium": 2, "Low": 1}

LEARNING_RESOURCES = {
    "SQL": ("Mode SQL Tutorial", "https://mode.com/sql-tutorial/", 24, "Cohort retention analysis with CTEs & window functions."),
    "Python": ("freeCodeCamp Python", "https://www.freecodecamp.org/learn/", 28, "Automated CSV-to-PostgreSQL data validation pipeline."),
    "Pandas": ("Kaggle Learn Pandas", "https://www.kaggle.com/learn/pandas", 20, "Student placement dataset cleaning and summary report."),
    "Power BI": ("Microsoft Learn Power BI", "https://learn.microsoft.com/en-us/training/powerplatform/power-bi", 22, "Executive retail KPI dashboard with DAX measures."),
    "React": ("React Official Learn", "https://react.dev/learn", 26, "Filterable job-tracker SPA with custom hooks."),
}


def build_recommendations(gap_report: dict) -> list[dict]:
    candidates = gap_report["missing"] + gap_report["improve"]
    candidates.sort(
        key=lambda x: (
            WEIGHT_ORDER.get(x["weight"], 1),
            1 if x.get("trending") else 0,
            x["gap"],
        ),
        reverse=True,
    )
    roadmap = []
    week = 1
    for idx, item in enumerate(candidates, start=1):
        title, url, base_hrs, project = LEARNING_RESOURCES.get(
            item["skill"],
            (f"{item['skill']} Official Docs", "https://roadmap.sh/", 16, f"Build a portfolio mini-project using {item['skill']}."),
        )
        est_hrs = max(4, round(base_hrs * (item["gap"] / max(1, item["required"]))))
        roadmap.append(
            {
                "rank": idx,
                "week": f"Week {week}",
                "skill": item["skill"],
                "priority": item["weight"],
                "trending": item.get("trending", False),
                "estimated_hours": est_hrs,
                "resource_title": title,
                "resource_url": url,
                "project_idea": project,
                "reason": f"{item['weight']} priority gap ({item['current']}% vs {item['required']}% required).",
            }
        )
        week += max(1, est_hrs // 12)
    return roadmap
