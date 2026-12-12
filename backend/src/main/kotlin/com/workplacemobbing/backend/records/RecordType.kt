package com.workplacemobbing.backend.records

import org.springframework.http.HttpStatus
import org.springframework.web.server.ResponseStatusException

enum class RecordType(val table: String, val id: String, writableColumns: String) {
    DEPARTMENTS("departments", "department_id", "name"),
    EMPLOYEES("employees", "employee_id", "first_name last_name email gender birth_date hire_date termination_date title department_id manager_id"),
    ATTENDANCE("attendance_logs", "attendance_id", "employee_id work_date check_in check_out"),
    LEAVES("leave_requests", "leave_request_id", "employee_id leave_type start_date end_date requested_at status decided_by decided_at decision_note"),
    REQUESTS("employee_requests", "request_id", "requester_id recipient_id request_type priority created_at seen_at first_response_at resolved_at outcome"),
    TASKS("tasks", "task_id", "title assigned_to assigned_by assigned_at due_at completed_at priority estimated_hours actual_hours status"),
    TASK_CHANGES("task_changes", "task_change_id", "task_id changed_by change_type old_due_at new_due_at changed_at"),
    MEETINGS("meetings", "meeting_id", "title meeting_type organizer_id starts_at duration_minutes"),
    PARTICIPANTS("meeting_participants", "participant_id", "meeting_id employee_id invited_at responded_at removed_at invitation_status attended"),
    FEEDBACK("feedback_events", "feedback_id", "employee_id given_by feedback_type visibility created_at"),
    REVIEWS("performance_reviews", "review_id", "employee_id reviewer_id period_year period_quarter score comment reviewed_at"),
    COMPLAINTS("complaints", "complaint_id", "reporter_id accused_id category occurred_on reported_at description status is_anonymous"),
    SURVEYS("surveys", "survey_id", "title description opens_on closes_on"),
    QUESTIONS("survey_questions", "question_id", "survey_id question_order question_text dimension"),
    ANSWERS("survey_answers", "answer_id", "question_id employee_id score answered_at");

    val columns = writableColumns.split(' ').toSet()
    val path = table.replace('_', '-')

    companion object {
        fun fromPath(path: String) = entries.firstOrNull { it.path == path }
            ?: throw ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown record type")
    }
}
