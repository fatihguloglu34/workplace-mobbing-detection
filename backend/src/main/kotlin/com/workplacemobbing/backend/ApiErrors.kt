package com.workplacemobbing.backend

import org.springframework.dao.DataIntegrityViolationException
import org.springframework.dao.DataAccessResourceFailureException
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import java.sql.SQLException

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(DataIntegrityViolationException::class)
    fun invalidData(exception: DataIntegrityViolationException): ProblemDetail {
        val errorCode = (exception.mostSpecificCause as? SQLException)?.errorCode
        val conflict = errorCode in setOf(1062, 1451, 1452)
        val status = if (conflict) HttpStatus.CONFLICT else HttpStatus.BAD_REQUEST
        val detail = if (conflict) "The record conflicts with an existing record or relationship."
            else "Check required fields, values and record constraints."
        return ProblemDetail.forStatusAndDetail(status, detail)
    }

    @ExceptionHandler(DataAccessResourceFailureException::class)
    fun databaseUnavailable() = ProblemDetail.forStatusAndDetail(
        HttpStatus.SERVICE_UNAVAILABLE, "The database is unavailable.",
    )
}
