package com.workplacemobbing.backend.risk

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.stereotype.Repository
import java.time.LocalDate

@Repository
class RiskImpactRepository(private val jdbc: NamedParameterJdbcTemplate) {
    fun taskPeriod(taskId: Int): EmployeeMonth? = jdbc.query(
        "SELECT assigned_to, assigned_at FROM tasks WHERE task_id = :id",
        mapOf("id" to taskId),
    ) { row, _ ->
        EmployeeMonth(row.getInt(1), row.getDate(2).toLocalDate().withDayOfMonth(1))
    }.singleOrNull()

    fun teamMeetingDate(meetingId: Int): LocalDate? = jdbc.query(
        "SELECT starts_at FROM meetings WHERE meeting_id = :id AND meeting_type = 'team'",
        mapOf("id" to meetingId),
    ) { row, _ -> row.getDate(1).toLocalDate() }.singleOrNull()

    fun activeTeamMembers(managerId: Int, date: LocalDate): List<Int> = jdbc.query(
        """
        SELECT employee_id FROM employees WHERE manager_id = :manager AND hire_date <= :date
          AND (termination_date IS NULL OR termination_date >= :date)
        """.trimIndent(),
        mapOf("manager" to managerId, "date" to date),
    ) { row, _ -> row.getInt(1) }

    fun nextReviewPeriod(employeeId: Int, year: Int, quarter: Int): EmployeeMonth? =
        jdbc.query(
            """
            SELECT reviewed_at FROM performance_reviews WHERE employee_id = :employeeId
              AND (period_year > :year OR (period_year = :year AND period_quarter > :quarter))
            ORDER BY period_year, period_quarter LIMIT 1
            """.trimIndent(),
            mapOf("employeeId" to employeeId, "year" to year, "quarter" to quarter),
        ) { row, _ -> EmployeeMonth(employeeId, row.getDate(1).toLocalDate().withDayOfMonth(1)) }.singleOrNull()

    fun employeePeriods(employeeId: Int): Set<EmployeeMonth> = jdbc.query(
        """
        SELECT period_month FROM risk_assessments WHERE employee_id = :id
        UNION
        SELECT DISTINCT CAST(DATE_FORMAT(m.starts_at, '%Y-%m-01') AS DATE)
        FROM meetings m JOIN employees e ON e.employee_id = :id AND e.manager_id = m.organizer_id
        WHERE m.meeting_type = 'team'
          AND DATE(m.starts_at) BETWEEN e.hire_date AND COALESCE(e.termination_date, '9999-12-31')
        """.trimIndent(),
        mapOf("id" to employeeId),
    ) { row, _ -> EmployeeMonth(employeeId, row.getDate(1).toLocalDate()) }.toSet()
}
