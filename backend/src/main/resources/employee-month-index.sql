WITH observations AS (
    SELECT employee_id, work_date AS observed_on FROM attendance_logs
    UNION ALL SELECT employee_id, DATE(requested_at) FROM leave_requests
    UNION ALL SELECT assigned_to, DATE(assigned_at) FROM tasks
    UNION ALL SELECT requester_id, DATE(created_at) FROM employee_requests
    UNION ALL SELECT employee_id, DATE(created_at) FROM feedback_events
    UNION ALL SELECT employee_id, reviewed_at FROM performance_reviews
    UNION ALL
    SELECT e.employee_id, DATE(m.starts_at)
    FROM meetings m JOIN employees e ON e.manager_id = m.organizer_id
    WHERE m.meeting_type = 'team'
      AND DATE(m.starts_at) BETWEEN e.hire_date AND COALESCE(e.termination_date, '9999-12-31')
), employee_months AS (
    SELECT DISTINCT o.employee_id, CAST(DATE_FORMAT(o.observed_on, '%Y-%m-01') AS DATE) AS period_month
    FROM observations o
    WHERE (:employeeId IS NULL OR o.employee_id = :employeeId)
      AND (:month IS NULL OR (o.observed_on >= :month AND o.observed_on < DATE_ADD(:month, INTERVAL 1 MONTH)))
)
SELECT p.employee_id, e.first_name, e.last_name, p.period_month, r.risk_score, r.risk_level
FROM employee_months p JOIN employees e ON e.employee_id = p.employee_id
LEFT JOIN risk_assessments r ON r.employee_id = p.employee_id AND r.period_month = p.period_month
WHERE e.hire_date < DATE_ADD(p.period_month, INTERVAL 1 MONTH)
  AND (e.termination_date IS NULL OR e.termination_date >= p.period_month)
ORDER BY p.period_month DESC, p.employee_id
LIMIT :limit OFFSET :offset
