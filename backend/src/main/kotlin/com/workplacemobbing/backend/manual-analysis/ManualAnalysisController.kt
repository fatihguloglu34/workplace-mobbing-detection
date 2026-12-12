package com.workplacemobbing.backend.manualanalysis

import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.LocalDate

@RestController
@RequestMapping("/api/manual-analyses")
class ManualAnalysisController(private val service: ManualAnalysisService) {
    @GetMapping
    fun list(
        @RequestParam("employee_id", required = false) employeeId: Int?,
        @RequestParam("period_month", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) month: LocalDate?,
        @RequestParam(defaultValue = "100") limit: Int,
        @RequestParam(defaultValue = "0") offset: Int,
    ) = service.list(employeeId, month, limit, offset)

    @GetMapping("/{id}")
    fun get(@PathVariable id: Int) = service.get(id)

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(@RequestBody request: ManualAnalysisRequest) = service.create(request)

    @PutMapping("/{id}")
    fun update(@PathVariable id: Int, @RequestBody request: ManualAnalysisRequest) = service.update(id, request)

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(@PathVariable id: Int) = service.delete(id)
}
