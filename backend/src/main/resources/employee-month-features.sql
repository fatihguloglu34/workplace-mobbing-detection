WITH period AS (
    SELECT CAST(:month AS DATE) AS starts, DATE_ADD(CAST(:month AS DATE), INTERVAL 1 MONTH) AS ends
), employee AS (
    SELECT e.employee_id, e.hire_date, e.termination_date, e.manager_id
    FROM employees e CROSS JOIN period p
    WHERE e.employee_id = :employeeId AND e.hire_date < p.ends
      AND (e.termination_date IS NULL OR e.termination_date >= p.starts)
), attendance AS (
    SELECT COUNT(*) AS count_rows,
           SUM(CASE WHEN WEEKDAY(a.work_date) >= 5 THEN TIME_TO_SEC(TIMEDIFF(a.check_out, a.check_in))
                    ELSE GREATEST(TIME_TO_SEC(TIMEDIFF(a.check_out, a.check_in)) - 32400, 0) END) / 3600 AS overtime_hours,
           SUM(WEEKDAY(a.work_date) >= 5) AS weekend_work_days
    FROM attendance_logs a JOIN employee e ON e.employee_id = a.employee_id CROSS JOIN period p
    WHERE a.work_date >= p.starts AND a.work_date < p.ends
), leaves AS (
    SELECT COUNT(*) AS leave_request_count,
           SUM(l.status <> 'pending') AS decided_leave_count,
           SUM(l.status = 'pending') AS pending_leave_count,
           AVG(CASE WHEN l.status <> 'pending' THEN l.status = 'rejected' END) AS leave_rejection_rate,
           AVG(TIMESTAMPDIFF(HOUR, l.requested_at, l.decided_at)) AS leave_decision_hours
    FROM leave_requests l JOIN employee e ON e.employee_id = l.employee_id CROSS JOIN period p
    WHERE l.requested_at >= p.starts AND l.requested_at < p.ends
), month_tasks AS (
    SELECT t.* FROM tasks t JOIN employee e ON t.assigned_to = e.employee_id CROSS JOIN period p
    WHERE t.assigned_at >= p.starts AND t.assigned_at < p.ends
), task_stats AS (
    SELECT COUNT(*) AS task_count,
           AVG(WEEKDAY(assigned_at) >= 5 OR HOUR(assigned_at) >= 19 OR HOUR(assigned_at) < 7) AS after_hours_task_rate,
           AVG(TIMESTAMPDIFF(HOUR, assigned_at, due_at) <= 24) AS short_deadline_task_rate,
           AVG(completed_at > due_at) AS late_task_rate,
           AVG(CAST(actual_hours AS DECIMAL(18,10)) / NULLIF(estimated_hours, 0)) AS actual_estimated_effort_ratio
    FROM month_tasks
), changes AS (
    SELECT SUM(c.change_type = 'deadline_shortened') AS deadline_shortening_count,
           SUM(c.change_type = 'priority_increased') AS priority_increase_count
    FROM task_changes c JOIN month_tasks t ON t.task_id = c.task_id
), requests AS (
    SELECT COUNT(*) AS request_count,
           SUM(r.first_response_at IS NOT NULL) AS answered_request_count,
           SUM(r.resolved_at IS NULL) AS unresolved_request_count,
           AVG(r.first_response_at IS NULL) AS unanswered_request_rate,
           AVG(TIMESTAMPDIFF(MINUTE, r.created_at, r.first_response_at)) / 60 AS average_response_hours
    FROM employee_requests r JOIN employee e ON e.employee_id = r.requester_id CROSS JOIN period p
    WHERE r.created_at >= p.starts AND r.created_at < p.ends
), invitations AS (
    SELECT COUNT(*) AS count_rows,
           AVG(mp.participant_id IS NULL OR mp.invitation_status = 'removed') AS meeting_access_loss_rate,
           AVG(mp.participant_id IS NOT NULL AND TIMESTAMPDIFF(MINUTE, mp.invited_at, m.starts_at) < 360) AS late_invitation_rate
    FROM employee e JOIN meetings m ON m.organizer_id = e.manager_id
    CROSS JOIN period p LEFT JOIN meeting_participants mp
      ON mp.meeting_id = m.meeting_id AND mp.employee_id = e.employee_id
    WHERE m.meeting_type = 'team' AND m.starts_at >= p.starts AND m.starts_at < p.ends
      AND DATE(m.starts_at) BETWEEN e.hire_date AND COALESCE(e.termination_date, '9999-12-31')
), feedback AS (
    SELECT COUNT(*) AS feedback_count,
           AVG(f.feedback_type IN ('warning', 'criticism') AND f.visibility <> 'private') AS public_negative_feedback_rate
    FROM feedback_events f JOIN employee e ON e.employee_id = f.employee_id CROSS JOIN period p
    WHERE f.created_at >= p.starts AND f.created_at < p.ends
), ordered_reviews AS (
    SELECT r.reviewed_at, r.score, r.period_year, r.period_quarter,
           LAG(r.score) OVER (ORDER BY r.period_year, r.period_quarter) AS previous_score
    FROM performance_reviews r JOIN employee e ON e.employee_id = r.employee_id
), monthly_review AS (
    SELECT r.score, r.previous_score FROM ordered_reviews r CROSS JOIN period p
    WHERE r.reviewed_at >= p.starts AND r.reviewed_at < p.ends
    ORDER BY r.period_year DESC, r.period_quarter DESC LIMIT 1
)
SELECT ROUND(COALESCE(a.overtime_hours, 0), 1) AS overtime_hours,
       COALESCE(a.weekend_work_days, 0) AS weekend_work_days,
       l.leave_request_count,
       COALESCE(l.decided_leave_count, 0) AS decided_leave_count,
       COALESCE(l.pending_leave_count, 0) AS pending_leave_count,
       ROUND(COALESCE(l.leave_rejection_rate, 0), 3) AS leave_rejection_rate,
       ROUND(COALESCE(l.leave_decision_hours, 0), 1) AS leave_decision_hours,
       t.task_count,
       ROUND(COALESCE(t.after_hours_task_rate, 0), 3) AS after_hours_task_rate,
       ROUND(COALESCE(t.short_deadline_task_rate, 0), 3) AS short_deadline_task_rate,
       ROUND(COALESCE(t.late_task_rate, 0), 3) AS late_task_rate,
       ROUND(COALESCE(t.actual_estimated_effort_ratio, 0), 2) AS actual_estimated_effort_ratio,
       COALESCE(c.deadline_shortening_count, 0) AS deadline_shortening_count,
       COALESCE(c.priority_increase_count, 0) AS priority_increase_count,
       r.request_count,
       COALESCE(r.answered_request_count, 0) AS answered_request_count,
       COALESCE(r.unresolved_request_count, 0) AS unresolved_request_count,
       ROUND(COALESCE(r.unanswered_request_rate, 0), 3) AS unanswered_request_rate,
       ROUND(COALESCE(r.average_response_hours, 0), 1) AS average_response_hours,
       ROUND(COALESCE(i.meeting_access_loss_rate, 0), 3) AS meeting_access_loss_rate,
       ROUND(COALESCE(i.late_invitation_rate, 0), 3) AS late_invitation_rate,
       f.feedback_count,
       ROUND(COALESCE(f.public_negative_feedback_rate, 0), 3) AS public_negative_feedback_rate,
       IF(pr.score IS NULL, 0, 1) AS has_performance_review,
       COALESCE(pr.score, 0) AS performance_score,
       IF(pr.previous_score IS NULL, 0, 1) AS has_performance_change,
       COALESCE(pr.score - pr.previous_score, 0) AS performance_score_change
FROM employee e CROSS JOIN attendance a CROSS JOIN leaves l CROSS JOIN task_stats t
CROSS JOIN changes c CROSS JOIN requests r CROSS JOIN invitations i CROSS JOIN feedback f
LEFT JOIN monthly_review pr ON TRUE
WHERE a.count_rows + l.leave_request_count + t.task_count + r.request_count + i.count_rows + f.feedback_count > 0
   OR pr.score IS NOT NULL
