package com.workplacemobbing.backend.records

import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.server.ResponseStatusException

@RestController
@RequestMapping("/api/records")
class RecordController(private val service: RecordService) {
    @GetMapping
    fun resources() = RecordType.entries.map { it.path }

    @GetMapping("/{resource}")
    fun list(
        @PathVariable resource: String,
        @RequestParam(defaultValue = "100") limit: Int,
        @RequestParam(defaultValue = "0") offset: Int,
    ): List<Map<String, Any?>> {
        if (limit !in 1..500 || offset < 0) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid limit or offset")
        return service.list(RecordType.fromPath(resource), limit, offset)
    }

    @GetMapping("/{resource}/{id}")
    fun get(@PathVariable resource: String, @PathVariable id: Int) = service.get(RecordType.fromPath(resource), id)

    @PostMapping("/{resource}")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(@PathVariable resource: String, @RequestBody fields: Map<String, Any?>) =
        service.create(RecordType.fromPath(resource), fields)

    @PatchMapping("/{resource}/{id}")
    fun update(@PathVariable resource: String, @PathVariable id: Int, @RequestBody fields: Map<String, Any?>) =
        service.update(RecordType.fromPath(resource), id, fields)

    @DeleteMapping("/{resource}/{id}")
    fun delete(@PathVariable resource: String, @PathVariable id: Int) = service.delete(RecordType.fromPath(resource), id)
}
