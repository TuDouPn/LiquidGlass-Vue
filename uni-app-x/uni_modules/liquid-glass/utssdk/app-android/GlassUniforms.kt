// Liquid Glass UI (MIT), Android port of GlassLayer.vue, GlassSwitch.vue,
// GlassSlider.vue and controls/glass/physics.ts. See LICENSE.upstream.
package uts.sdk.modules.liquidGlass

import android.opengl.GLES30.*
import kotlin.math.*
import uts.sdk.modules.liquidGlass.GlassDefaults as D

internal data class Track(val slider: Boolean, val length: Float, val radius: Float, val accent: Int, val box: Boolean = false) {
    fun draw(canvas: android.graphics.Canvas, paint: android.graphics.Paint, fill: Float) {
        val start = (canvas.width - length) * 0.5f
        val mid = canvas.height * 0.5f
        if (box) {
            val half = length / 2
            paint.color = 0xffc6c5c9.toInt()
            canvas.drawRoundRect(start, mid-half, start+length, mid+half, radius, radius, paint)
            paint.color = accent
            paint.alpha = (fill * 255).roundToInt()
            canvas.drawRoundRect(start, mid-half, start+length, mid+half, radius, radius, paint)
            return
        }
        paint.color = 0xffc6c5c9.toInt()
        canvas.drawRoundRect(start, mid-radius, start+length, mid+radius, radius, radius, paint)
        if (fill <= 0f) return
        paint.color = accent
        if (!slider) paint.alpha = (fill * 255).roundToInt()
        val w = if (slider) max(2*radius, length * fill) else length
        canvas.drawRoundRect(start, mid-radius, start+w, mid+radius, radius, radius, paint)
    }
}

internal data class GlassParams(
    val mode: Int = 2, val radius: Float = 28f, val tint: Float = 0.62f, val blur: Float = 3f,
    val press: Float = 0f, val stretch: Float = 0f, val center: Float = 0f, val unit: Float = 1f,
    val track: Track? = null, val fill: Float = 0f, val color: Int = -1, val reflection:Reflection? = null,
    val tile:android.graphics.Bitmap?=null, val phase:Float=0f, val confirm:Boolean=false
)

internal class GlassUniforms(
    private val program: Int, w: Int, h: Int, private val dp: Float, private val kind: String
) {
    private val width = w.toFloat()
    private val height = h.toFloat()
    private val ids = mutableMapOf<String, Int>()
    private fun id(name: String) = ids.getOrPut(name) { glGetUniformLocation(program, name) }
    private fun set(name: String, a: Float) = glUniform1f(id(name), a)
    private fun set(name: String, a: Float, b: Float) = glUniform2f(id(name), a, b)
    private fun set(name: String, a: Float, b: Float, c: Float) = glUniform3f(id(name), a, b, c)
    private fun set(name: String, a: Float, b: Float, c: Float, d: Float) = glUniform4f(id(name), a, b, c, d)
    private fun mix(a: Float, b: Float, t: Float) = a + (b - a) * t

    init {
        glUniform1i(id("uBack"), 1)
        for (name in listOf("uActive", "uFront", "uAround", "uFrostPic")) glUniform1i(id(name), 2)
        set("uBackRegion", 0f, 0f, 1f, 1f)
        set("uTextured", 1f)
        set("uLensOn", 1f)
        set("uLightDir", 1f, 0f)
        set("uSurface", 1f, 1f, 1f)
        set("uColor", 1f, 1f, 1f)
        set("uBorder", 1f, 1f, 1f)
        set("uFrostCenter", 1f, 1f, 1f)
        if (kind == "slider" || kind == "switch" || kind == "checkbox") set("uFrostEdge", 233f/255, 235f/255, 239f/255)
        set("uMirror", 0f, 0f, 1f, 0f)
        set("uFall", 1f)
        set("uUnder", 0f, 1f)
        set("uAroundBox", 0f, 0f, 1f, 1f)
        set("uBounce", 1f, 0f)
        set("uRimWidth", 1f)
        set("uFresnel", 0.02f)
        set("uFrostMix", 1f)
        if (kind == "card" || kind == "button") set("uFrostEdge", 1f)
        if (kind == "card" || kind == "button") {
            val n = GlassShaders.TAPS
            val spiral = FloatArray(n * 3)
            for (i in 0 until n) {
                val r = 2.5 * sqrt((i + 0.5) / n)
                val a = (i + 0.5) * 2.39996323
                spiral[i*3] = (r * cos(a)).toFloat()
                spiral[i*3+1] = (r * sin(a)).toFloat()
                spiral[i*3+2] = exp(-0.5*r*r).toFloat()
            }
            glUniform1i(id("uFrostTaps"), n)
            glUniform3fv(id("uSpiral[0]"), n, spiral, 0)
        }
    }

    fun applyFrame(p: GlassParams) {
        val control = kind == "slider" || kind == "switch" || kind == "checkbox"
        val unit = if (control) p.unit else height / (if (p.tile!=null || p.confirm) 80f else 120f)
        set("uSize", width, height)
        set("uUnit", unit)
        set("uDevicePx", 1f / unit)
        set("uBlurShift", log2(unit / 2.27f))
        if (control) lens(p, unit) else layer(p, unit)
    }

    private fun layer(p: GlassParams, unit: Float) {
        set("uMarquee",if (p.tile!=null) width/p.tile.width else 0f,p.phase)
        set("uMag",if (p.tile!=null) 0.1f else 0f)
        set("uColor", ((p.color shr 16) and 255)/255f, ((p.color shr 8) and 255)/255f, (p.color and 255)/255f)
        val card = kind == "card" && !p.confirm
        val blurOnly = p.mode == 1
        val half = min(width, height) / (2 * unit)
        val r = min(p.radius * dp / unit, half - 0.5f * dp / unit).coerceAtLeast(0f)
        val depth = if (card && !blurOnly) D.cardDepth * half else 0f
        val field = min(max(depth, r), half - 0.5f * dp / unit)
        val light = if (card) 0.55f else 1f
        val env = p.reflection
        val clear = ((1f-p.tint)/0.4f).coerceIn(0f,1f)
        val mirror = if (env==null || blurOnly || p.tile!=null) 0f else clear*light
        val reach = (height * 0.55f).coerceIn(24*dp,96*dp) / unit
        glUniform1i(id("uAround"),if (env!=null) 3 else 2)
        if (env!=null) {
            // PixelCopy is top-down. Invert the box instead of flipping the bitmap on the CPU.
            if (env.image==null) {
                set("uAroundBox",-env.x/unit,-env.y/unit,env.w/unit,env.h/unit)
                set("uAroundScale",0.5f*unit/dp)
            } else {
                set("uAroundBox",-env.x/unit,(env.h-env.y)/unit,env.w/unit,-env.h/unit)
                set("uAroundScale",env.image.width*unit/env.w)
            }
        }
        set("uReach",reach)
        set("uSoft",reach)
        set("uMirror",mirror,0.7f*mirror,0.58f*min(half,reach),0.65f)
        set("uSeen",0.25f,0.35f,0.4f,1.8f)
        set("uBounce",0.6f,clear)
        set("uUnder",0.08f,0.24f)
        set("uCenter", width/(2*unit), height/(2*unit))
        set("uHalf", width/(2*unit), height/(2*unit))
        set("uRadius", r)
        set("uCorners", r, r, r, r)
        set("uFieldCorners", field, field, field, field)
        set("uFieldRadius", field)
        set("uCssPx", dp / unit)
        set("uBand", depth)
        set("uBezel", depth, D.cardRefraction * 0.5f * depth, 1f, 0.2f * D.cardDispersion)
        set("uBezelShine", if (card) D.cardShine else 0f)
        set("uBevel", if (card) min(50.4f, r * 1.2f).coerceAtLeast(2f) else mix(50.4f, 62f, p.press))
        set("uSaturation", if (card) D.cardSaturation else 1f)
        set("uBendCurve", if (card) 12f else 1.6f)
        set("uEdgeBand", if (card) 0.35f * D.cardDepth else 0.35f)
        set("uRefract", if (blurOnly) 0f else mix(44f, 37f, p.press))
        set("uDisp", if (card) D.cardDispersion else D.dispersion)
        set("uBlurCenter", D.blurCenter)
        set("uBlurEdge", D.blurEdge)
        set("uFrostBlur", (if (blurOnly) 7f else p.blur) * dp / unit)
        set("uFrost", p.tint)
        set("uRim", D.rimIntensity * light * (if (card) D.cardRim else 1f))
        set("uCaustic", D.causticStrength * light)
        set("uInner", D.innerShading * light * (if (card) D.cardInner else 1f))
        set("uTopBase", 0.02f * light)
        set("uTopRefl", D.topReflection * light)
        set("uBorderWidth", if (card) D.cardBorder * dp / unit else 0f)
        set("uBorderAlpha", if (card) D.cardAlpha else 0f)
        if (p.confirm) {
            val pc=p.press
            set("uBevel",mix(33.6f,55.8f,pc))
            set("uMag",0.12f*pc)
            set("uRefract",mix(6f,37f,pc)*0.9f*mix(0.06f,1f,pc))
            set("uDisp",0.12f*pc)
            set("uBlurCenter",mix(4f,0.35f,pc))
            set("uBlurEdge",mix(4f,2.2f,pc))
        }
        if (p.tile!=null) {
            set("uBevel",33.6f)
            set("uRefract",19.8f)
            set("uDisp",0.12f)
            set("uBlurCenter",0f)
            set("uBlurEdge",2.2f)
        }
    }

    private fun lens(p: GlassParams, unit: Float) {
        val slider = kind == "slider"
        val track = p.track ?: return
        set("uFill", p.fill)
        if (slider) set("uTrack", (width - track.length) / (2*unit), height / (2*unit), track.radius / unit, track.length / unit)
        else if (track.box) set("uTrack", width/(2*unit), height/(2*unit), D.box, 0f)
        else set("uTrack", 0f, 0f, 0f, 0f)
        val pc = p.press.coerceIn(0f, 1f)
        val press = p.press.coerceIn(-0.12f, 1.15f)
        if (track.box) {
            // GlassCheckbox.vue keeps the cap clear and bent even at rest.
            val scale = D.box * D.cap * D.boxSwell / 120
            val half = D.box * D.cap * mix(1f, D.boxSwell, press) / 2
            set("uCenter", width/(2*unit), height/(2*unit))
            set("uStretch", 1f, 1f)
            set("uShift", 0f, 0f)
            set("uHalf", half, half)
            set("uRadius", 0.6f*half)
            set("uBevel", mix(D.box * D.cap * 0.42f, D.bevelWidth * scale, pc))
            set("uRefract", D.refraction * scale * mix(D.restBend, 1f, pc))
            set("uDisp", D.dispersion)
            set("uBlurC", D.blurCenter)
            set("uBlurE", D.blurEdge)
            set("uFrost", 0f)
            set("uRim", D.rimIntensity)
            set("uTopRefl", D.topReflection)
            set("uInner", D.innerShading)
            set("uCaustic", D.causticStrength)
            set("uShOp", D.shadowOpacity * mix(0.55f, 1f, pc))
            set("uShSoft", D.shadowSoftness * scale * mix(0.6f, 1f, pc))
            set("uShOff", D.shadowOffset * scale * mix(0.5f, 1f, pc))
            return
        }
        val k = if (slider) 1f else D.knobH * D.switchScale / D.lensH
        val restHeight = if (slider) D.restH else D.knobH
        val hx = 0.5f * if (slider) mix(D.restW, D.lensW, press) else D.knobW * mix(1f, D.switchScale, press)
        val hy = 0.5f * mix(restHeight, D.lensH * k, press)
        val stretch = abs(p.stretch)
        set("uCenter", p.center / unit, height / (2 * unit))
        set("uStretch", 1f + stretch, 1f - stretch*0.45f)
        set("uShift", -60f * p.stretch, 0f)
        set("uHalf", hx, hy)
        set("uRadius", min(hx, hy) - 1f)
        set("uBevel", mix(restHeight * 0.42f, D.bevelWidth * k, pc))
        set("uRefract", mix(D.restRefraction * k, if (slider) D.refraction else D.switchRefraction, pc) * mix(0.06f, 1f, pc))
        set("uDisp", D.dispersion * pc)
        set("uBlurC", mix(D.frostBlur, D.blurCenter, pc))
        set("uBlurE", mix(D.frostBlur, D.blurEdge, pc))
        set("uFrost", 1f - pc)
        set("uRim", D.rimIntensity * mix(0.04f, 1f, pc))
        set("uTopRefl", D.topReflection * pc)
        set("uInner", D.innerShading * pc)
        set("uCaustic", D.causticStrength * pc)
        set("uShOp", D.shadowOpacity * mix(0.55f, 1f, pc) * pc)
        set("uShSoft", D.shadowSoftness * k * mix(0.6f, 1f, pc))
        set("uShOff", D.shadowOffset * k * mix(0.5f, 1f, pc))
    }
}
