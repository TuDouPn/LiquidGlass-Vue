// Analytical stepSpring from scripts/uni/components/upstream/controls/glass/physics.ts.
// Liquid Glass UI, MIT. See LICENSE.upstream.
package uts.sdk.modules.liquidGlass

import kotlin.math.*

internal class Spring(var x: Float = 0f, var v: Float = 0f) {
    fun reset(value: Float) {
        x = value
        v = 0f
    }

    fun step(target: Float, omega: Float, zeta: Float, dt: Float): Boolean {
        val d = x - target
        if (zeta > 0.9995f) {
            val b = v + omega * d
            val e = exp(-omega * dt)
            x = target + (d + b * dt) * e
            v = (v - omega * b * dt) * e
        } else {
            val wd = omega * sqrt(1f - zeta * zeta)
            val b = (v + zeta * omega * d) / wd
            val e = exp(-zeta * omega * dt)
            val c = cos(wd * dt)
            val s = sin(wd * dt)
            val y = (d * c + b * s) * e
            x = target + y
            v = e * wd * (b * c - d * s) - zeta * omega * y
        }
        if (abs(x-target) < 0.0005f && abs(v) < 0.005f) {
            reset(target)
            return false
        }
        return true
    }
}
