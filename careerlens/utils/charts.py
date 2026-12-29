import plotly.graph_objects as go


def readiness_gauge_chart(readiness_pct: float, label: str):
    fig = go.Figure(
        go.Indicator(
            mode="gauge+number",
            value=readiness_pct,
            number={"suffix": "%"},
            title={"text": f"Career Readiness ({label})"},
            gauge={
                "axis": {"range": [0, 100]},
                "bar": {"color": "#2563EB"},
                "steps": [
                    {"range": [0, 40], "color": "#FEE2E2"},
                    {"range": [40, 75], "color": "#FEF3C7"},
                    {"range": [75, 100], "color": "#DCFCE7"},
                ],
            },
        )
    )
    fig.update_layout(height=280, margin=dict(l=20, r=20, t=40, b=10))
    return fig


def skill_radar_chart(items: list[dict]):
    subset = items[:8]
    labels = [x["skill"] for x in subset]
    current = [x["current"] for x in subset]
    required = [x["required"] for x in subset]

    fig = go.Figure()
    fig.add_trace(go.Scatterpolar(r=required, theta=labels, fill="toself", name="Required", line_color="#6D28D9"))
    fig.add_trace(go.Scatterpolar(r=current, theta=labels, fill="toself", name="My Level", line_color="#2563EB"))
    fig.update_layout(polar=dict(radialaxis=dict(visible=True, range=[0, 100])), height=320)
    return fig


def gap_doughnut_chart(possessed: int, improve: int, missing: int):
    fig = go.Figure(
        data=[
            go.Pie(
                labels=["Possessed", "Needs Improvement", "Missing"],
                values=[possessed, improve, missing],
                hole=0.55,
                marker_colors=["#16A34A", "#D97706", "#DC2626"],
            )
        ]
    )
    fig.update_layout(height=300, margin=dict(l=10, r=10, t=20, b=10))
    return fig
