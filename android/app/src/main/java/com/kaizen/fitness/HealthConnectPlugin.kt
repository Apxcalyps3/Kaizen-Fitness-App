package com.kaizen.fitness

import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.Period

@CapacitorPlugin(name = "HealthConnect")
class HealthConnectPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val stepPermissions = setOf(HealthPermission.getReadPermission(StepsRecord::class))

    private fun sdkStatus(): Int = HealthConnectClient.getSdkStatus(context)

    private fun clientOrNull(): HealthConnectClient? =
        if (sdkStatus() == HealthConnectClient.SDK_AVAILABLE) {
            HealthConnectClient.getOrCreate(context)
        } else {
            null
        }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val status = sdkStatus()
        val ret = JSObject()
        ret.put("available", status == HealthConnectClient.SDK_AVAILABLE)
        ret.put(
            "status",
            when (status) {
                HealthConnectClient.SDK_AVAILABLE -> "available"
                HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
                else -> "unavailable"
            }
        )
        call.resolve(ret)
    }

    @PluginMethod
    fun hasStepPermission(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(JSObject().put("granted", false))
            return
        }
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                call.resolve(JSObject().put("granted", granted.containsAll(stepPermissions)))
            } catch (e: Exception) {
                call.reject("Failed to check Health Connect permissions: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun requestStepPermission(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.reject("Health Connect is not available on this device", "UNAVAILABLE")
            return
        }
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (granted.containsAll(stepPermissions)) {
                    call.resolve(JSObject().put("granted", true))
                    return@launch
                }
                val intent = PermissionController.createRequestPermissionResultContract()
                    .createIntent(context, stepPermissions)
                startActivityForResult(call, intent, "handleStepPermissionResult")
            } catch (e: Exception) {
                call.reject("Failed to request Health Connect permission: ${e.message}", e)
            }
        }
    }

    @ActivityCallback
    fun handleStepPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val granted = PermissionController.createRequestPermissionResultContract()
            .parseResult(result.resultCode, result.data)
        call.resolve(JSObject().put("granted", granted.containsAll(stepPermissions)))
    }

    @PluginMethod
    fun getStepsForRange(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.reject("Health Connect is not available on this device", "UNAVAILABLE")
            return
        }
        val end = try {
            call.getString("endDate")?.let { LocalDate.parse(it) } ?: LocalDate.now()
        } catch (_: Exception) {
            LocalDate.now()
        }
        val start = try {
            call.getString("startDate")?.let { LocalDate.parse(it) } ?: end.minusDays(13)
        } catch (_: Exception) {
            end.minusDays(13)
        }
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.containsAll(stepPermissions)) {
                    call.reject("Step permission not granted", "PERMISSION_DENIED")
                    return@launch
                }
                val response = client.aggregateGroupByPeriod(
                    AggregateGroupByPeriodRequest(
                        metrics = setOf(StepsRecord.COUNT_TOTAL),
                        timeRangeFilter = TimeRangeFilter.between(
                            start.atStartOfDay(),
                            end.plusDays(1).atStartOfDay()
                        ),
                        timeRangeSlicer = Period.ofDays(1)
                    )
                )
                val days = JSArray()
                for (bucket in response) {
                    val day = JSObject()
                    day.put("date", bucket.startTime.toLocalDate().toString())
                    day.put("steps", bucket.result[StepsRecord.COUNT_TOTAL] ?: 0L)
                    days.put(day)
                }
                call.resolve(JSObject().put("days", days))
            } catch (e: Exception) {
                call.reject("Failed to read steps: ${e.message}", e)
            }
        }
    }

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }
}
