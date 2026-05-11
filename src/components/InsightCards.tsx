import { getStudentDashboardData } from "@/modules/dashboard/managementData";

export async function InsightCards() {
  const data = await getStudentDashboardData();
  const hasActivity = data.completed_tasks + data.teacher_feedback + data.writing_submissions + data.speaking_submissions > 0;

  const cards = hasActivity
    ? [
        {
          type: "recommendation",
          severity: "amber",
          title: "Next practice recommendation",
          message: data.recommended_next_practice,
          action: "Continue with the next scored practice activity.",
        },
        {
          type: "feedback",
          severity: data.teacher_feedback > 0 ? "green" : "amber",
          title: "Teacher feedback status",
          message: `${data.teacher_feedback} feedback item(s) are visible to the student.`,
          action: "Review feedback before starting the next mock test.",
        },
      ]
    : [
        {
          type: "baseline",
          severity: "amber",
          title: "No personalised insights yet",
          message: "Insights are generated only after persisted attempts, submissions, or teacher feedback exist.",
          action: data.recommended_next_practice,
        },
      ];

  return (
    <section className="grid grid-2">
      {cards.map((card) => (
        <article className="card" key={card.title}>
          <p className={"badge " + card.severity}>{card.type}</p>
          <h3>{card.title}</h3>
          <p>{card.message}</p>
          <p><strong>Recommended action:</strong> {card.action}</p>
          <div className="btn-row">
            <button className="button">Open practice</button>
            <button className="button secondary">Review later</button>
          </div>
        </article>
      ))}
    </section>
  );
}
