// Native adapter for the App-Vue GlassSlider and GlassSwitch input paths.
// Liquid Glass UI, MIT. See LICENSE.upstream.
package uts.sdk.modules.liquidGlass

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.os.Build
import android.animation.ValueAnimator
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import android.widget.TextView
import kotlin.math.*
import uts.sdk.modules.liquidGlass.GlassDefaults as D

class GlassControl(
    ctx: Context,
    private val kind: String,
    private val send: (String, Double) -> Unit
) : FrameLayout(ctx) {
    private val slider = kind == "slider"
    private val box = kind == "checkbox"
    private val action = kind == "action"
    private val button = kind == "button" || action
    private var pull = true
    private var phase = "idle"
    private var holdUntil = 0L
    private val dp = resources.displayMetrics.density
    private var low = 0.0
    private var high = 1.0
    private var step = 1.0
    private var committed = 0.0
    private var preview = 0.0
    private var pointer = -1
    private var startX = 0f
    private var startPosition = 0f
    private var moved = false
    private val trail = ArrayDeque<Pair<Float, Long>>()
    private val position = Spring()
    private val press = Spring()
    private var stretch = 0f
    private val pullX = Spring()
    private val pullY = Spring()
    private var targetX = 0f
    private var targetY = 0f
    private var dragPosition: Float? = null
    private var pressed = false
    private var scheduled = false
    private var lastTime = 0L
    private val ink = Paint(Paint.ANTI_ALIAS_FLAG)
    private val caption = object:TextView(ctx) {
        var began = 0L
        val stroke=Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style=Paint.Style.STROKE
            strokeWidth=2.1f*dp
            strokeCap=Paint.Cap.ROUND
        }
        override fun onDraw(canvas:Canvas) {
            if (!action || began==0L) { super.onDraw(canvas); return }
            val reduced=Build.VERSION.SDK_INT>=26 && !ValueAnimator.areAnimatorsEnabled()
            val ms=if (reduced) 1200f else (System.nanoTime()-began)*1e-6f
            val label=text.toString()
            val mid=height*0.5f
            val offset=if (phase=="idle") 0f else 12*dp
            var x=(width-paint.measureText(label))/2+offset
            stroke.color=currentTextColor
            if (phase=="pending") {
                canvas.drawArc(x-24*dp,mid-8*dp,x-8*dp,mid+8*dp,ms*0.48f,258f,false,stroke)
            } else if (phase=="success") {
                val t=((ms-60)/480).coerceIn(0f,1f)
                val p=min(1f,t*3)
                val q=((t-1f/3)*1.5f).coerceIn(0f,1f)
                canvas.drawLine(x-24*dp,mid,x+(-24+5*p)*dp,mid+5*p*dp,stroke)
                if(q>0f) canvas.drawLine(x-19*dp,mid+5*dp,x+(-19+11*q)*dp,mid+(5-11*q)*dp,stroke)
            }
            val baseline=mid-(paint.ascent()+paint.descent())/2
            for (i in label.indices) {
                val t=((ms-10*i)/250).coerceIn(0f,1f)
                val a=1-(1-t).pow(4)
                paint.color=currentTextColor
                paint.alpha=(255*a).roundToInt()
                if (a<1f) paint.setShadowLayer(10*dp*(1-a),0f,0f,currentTextColor)
                canvas.drawText(label,i,i+1,x,baseline,paint)
                paint.clearShadowLayer()
                x+=paint.measureText(label,i,i+1)
            }
            paint.alpha=255
            if (!reduced && (phase=="pending" || ms<550)) postInvalidateOnAnimation()
        }
    }
    private var accent = 0xff3291ff.toInt()
    private var trackDp = if (slider) 12f else 28f
    private var tint = 0.6f
    private val unit get() = trackDp * dp / if (box) D.box else if (slider) D.trackHeight else D.trackH
    private val length get() = if (box) D.box * unit else if (slider) max(1f, width - 48*dp) else D.trackW * unit
    private val leftEdge get() = (width - length) * 0.5f
    private val travel get() = (D.trackW - D.knobW - (D.trackH-D.knobH)) * unit

    private fun track() = Track(slider, length, trackDp * dp * (if (box) 0.3f else 0.5f), accent, box)
    private val rail = object : View(ctx) {
        override fun onDraw(canvas: Canvas) {
            track().draw(canvas, ink, position.x.coerceIn(0f, 1f))
            if (box) return
            val halfW = (if (slider) D.restW else D.knobW) * unit / 2
            val halfH = (if (slider) D.restH else D.knobH) * unit / 2
            val x = center()
            val y = height / 2f
            ink.color = Color.WHITE
            canvas.drawRoundRect(x-halfW, y-halfH, x+halfW, y+halfH, halfH, halfH, ink)
        }
    }
    private val lens = GlassTexture(ctx, if (action) "button" else kind) { state ->
        if (!button) rail.alpha = if (state.startsWith("fallback")) 1f else 0f
    }

    init {
        isClickable = true
        isFocusable = true
        if (!button) {
            addView(rail, LayoutParams(-1, -1))
        }
        addView(lens, LayoutParams(-1, -1))
        if (button) {
            caption.gravity = Gravity.CENTER
            caption.setTextColor(0xff182f50.toInt())
            caption.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 15f)
            caption.paint.isFakeBoldText = true
            addView(caption, LayoutParams(-1, -1))
        }
    }

    fun setSource(view: View?, overlay:Boolean=false, panel:Boolean=false) {
        if (button) lens.setSource(view,overlay,panel)
    }

    fun setStyle(size: String, color: String, cover: Float, live: Boolean) {
        if (button) {
            pull = size!="fixed"
            caption.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, if (pull) 16f else 14f)
        }
        if (action && phase!=size) {
            phase=size
            caption.began=System.nanoTime()
            holdUntil=if (size=="success") caption.began+1140000000L else 0L
            caption.invalidate()
        }
        lens.live = live
        tint = cover.coerceIn(0f, 1f)
        accent = runCatching { Color.parseColor(color) }.getOrDefault(0xff3291ff.toInt())
        if (button) caption.setTextColor(if (accent == Color.WHITE) 0xff182f50.toInt() else Color.WHITE)
        trackDp = if (box) 22f else if (slider) when (size) { "sm" -> 8f; "lg" -> 18f; "xl" -> 26f; else -> 12f }
            else when (size) { "sm" -> 22f; "lg" -> 36f; else -> 28f }
        schedule()
    }

    fun setValues(value: Double, min: Double, max: Double, increment: Double, label: String, disabled: Boolean) {
        if (disabled || min != low || max != high || step != increment) cancelGesture()
        isEnabled = !disabled
        alpha = if (disabled) 0.45f else 1f
        contentDescription = label
        if (button) {
            caption.text = label
            return
        }
        low = min
        high = max.coerceAtLeast(min)
        step = if (increment > 0) increment else 1.0
        val next = value.coerceIn(low, high)
        if (pointer != -1 && next == committed) return
        if (pointer != -1) cancelGesture()
        committed = next
        preview = next
        if (width == 0) position.reset(fraction(next))
        schedule()
    }

    private fun fraction(value: Double) =
        if (high <= low) 0f else ((value-low) / (high-low)).toFloat().coerceIn(0f, 1f)

    override fun onSizeChanged(w: Int, h: Int, oldW: Int, oldH: Int) {
        super.onSizeChanged(w, h, oldW, oldH)
        paintLens()
    }

    private fun center(): Float {
        if (!slider) return width/2f + (position.x - 0.5f) * travel
        val t = press.x.coerceIn(0f, 1f)
        val hx = (D.restW + (D.lensW - D.restW) * press.x) * 0.5f
        val inset = min(length/2, hx * (1 - 0.44f*t) * unit)
        return leftEdge + (position.x * length - D.lead*unit*t).coerceIn(inset, length - inset)
    }

    private fun paintLens() {
        // Retained panels have zero-sized native children before their first layout.
        if (width <= 0 || height <= 0) return
        if (button) {
            val p = press.x
            val grow = 1f + p * min(0.08f, 12*dp / width)
            fun along(axis: Spring, length: Int) =
                min(0.12f, 0.5f * abs(axis.x)*dp/length + 0.00007f*abs(axis.v))
            val sx = 1 + along(pullX, width)
            val sy = 1 + along(pullY, height)
            translationX = pullX.x * dp
            translationY = pullY.x * dp
            scaleX = grow * sx / sqrt(sy)
            scaleY = grow * sy / sqrt(sx)
            lens.updateLens(GlassParams(radius = if (pull) height / (2*dp) else 20f, tint = tint, color = accent, blur = 0f, press = p.coerceIn(0f, 1f)))
        } else {
            if (rail.alpha > 0f) rail.invalidate()
            lens.updateLens(GlassParams(press = press.x, center = center(), stretch = stretch, unit = unit,
                track = track(), fill = position.x.coerceIn(0f, 1f)))
        }
    }

    private fun schedule() {
        if (scheduled || !isAttachedToWindow || windowVisibility != VISIBLE) return
        scheduled = true
        postOnAnimation(frame)
    }

    private val frame = Runnable {
        scheduled = false
        val now = System.nanoTime()
        val dt = if (lastTime == 0L) 1f/120 else ((now - lastTime)*1e-9f).coerceIn(0f, 0.05f)
        val target = dragPosition ?: fraction(preview)
        val travelling = !box && !button && !slider && dragPosition == null && abs(position.x-target) > 0.08f
        val down = if (pressed || travelling || phase=="pending" || now<holdUntil) 1f else 0f
        var moving = false
        if (Build.VERSION.SDK_INT >= 26 && !ValueAnimator.areAnimatorsEnabled()) {
            position.reset(target)
            press.reset(if (pressed) 1f else 0f)
            stretch = 0f
            pullX.reset(0f)
            pullY.reset(0f)
        } else {
            if (now<holdUntil) moving=true
            val dragging = dragPosition != null
            val rate = if (box) 18f else if (slider) D.smoothing else if (dragging) 40f else 15f
            val damping = if (box || slider || dragging) 1f else 1f - D.knobBounce
            moving = position.step(target, rate, damping, dt) || moving
            moving = press.step(down, D.pressOmega, D.pressZeta, dt) || moving
            if (button) {
                val following = pointer >= 0
                val period = if (following) 0.18f + 0.0005f * width / dp else 0.5f
                val zeta = if (following) 1f else 0.58f
                val omega = (2f * PI / period).toFloat()
                moving = pullX.step(targetX, omega, zeta, dt) || moving
                moving = pullY.step(targetY, omega, zeta, dt) || moving
            }
            if (slider) {
                val goal = (position.v * length / unit * 0.00009f).coerceIn(-0.04f, 0.04f)
                stretch += (goal-stretch) * min(1f, dt * 18f)
                moving = moving || abs(stretch) > 1e-4f
            }
        }
        paintLens()
        lastTime = if (moving) now else 0L
        if (moving) schedule()
    }

    private fun scrub(f: Float) {
        val next = (low + floor(f.coerceIn(0f,1f) * (high-low) / step + 0.5) * step).coerceIn(low, high)
        if (next != preview) {
            preview = next
            send("preview", next)
            schedule()
        }
    }

    private fun endGesture() {
        pointer = -1
        targetX = 0f
        targetY = 0f
        pressed = false
        dragPosition = null
        parent?.requestDisallowInterceptTouchEvent(false)
        schedule()
    }

    private fun cancelGesture() {
        if (pointer == -1) return
        endGesture()
        if (slider) {
            preview = committed
            send("cancel", committed)
        }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (!isEnabled) return false
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                pointer = event.getPointerId(0)
                startX = event.x
                startPosition = fraction(committed)
                moved = false
                pressed = true
                trail.clear()
                trail.addLast(startX to event.eventTime)
                if (!button && !box) parent?.requestDisallowInterceptTouchEvent(true)
                if (slider && abs(startX - center()) > (D.restW/2 + 8) * unit) {
                    startPosition = (startX - leftEdge) / length
                    scrub(startPosition)
                }
                schedule()
            }
            MotionEvent.ACTION_CANCEL -> cancelGesture()
            MotionEvent.ACTION_POINTER_UP -> if (event.getPointerId(event.actionIndex) == pointer) cancelGesture()
            MotionEvent.ACTION_MOVE, MotionEvent.ACTION_UP -> {
                val index = event.findPointerIndex(pointer)
                if (index < 0) return true
                val x = event.getX(index)
                val y = event.getY(index)
                val dx = x - startX
                if (slider) scrub(startPosition + dx / length)
                else if (button) {
                    val limit = min(10f, 3f + 0.04f * width/dp)
                    fun band(d: Float): Float {
                        val beyond = d/dp
                        return sign(beyond) * limit * (1f - 1f/(1f+abs(beyond)*0.55f/limit))
                    }
                    targetX = band(x - x.coerceIn(0f, width.toFloat()))
                    targetY = band(y - y.coerceIn(0f, height.toFloat()))
                    if (targetX != 0f || targetY != 0f) moved = true
                    if (!pull) { targetX=0f; targetY=0f }
                    schedule()
                } else if (!box && event.actionMasked == MotionEvent.ACTION_MOVE) {
                    trail.addLast(x to event.eventTime)
                    while (trail.size > 2 && event.eventTime - trail.first().second > D.flickWindow) trail.removeFirst()
                    if (moved || abs(dx) >= 3*dp) {
                        moved = true
                        dragPosition = (startPosition + dx / travel).coerceIn(0f, 1f)
                        schedule()
                    }
                }
                if (event.actionMasked == MotionEvent.ACTION_UP) {
                    val activate = pressed
                    val drag = dragPosition
                    endGesture()
                    if (slider) {
                        if (preview != committed) {
                            committed = preview
                            send("commit", committed)
                        }
                    } else if (!button && moved) {
                        val first = trail.first()
                        val dt = event.eventTime - first.second
                        val speed = if (dt > 0 && dt <= D.flickWindow*2) (x-first.first)/dp/dt else 0f
                        val next = if (abs(speed) >= D.flickSpeed) speed > 0 else (drag ?: 0f) > 0.5f
                        if (next != (committed > 0)) performClick()
                    } else if (activate && !moved) performClick()
                }
            }
        }
        return true
    }

    override fun performClick(): Boolean {
        if (!isEnabled || slider) return false
        super.performClick()
        if (button) send("commit", 1.0)
        else {
            committed = if (committed == 0.0) 1.0 else 0.0
            preview = committed
            schedule()
            send("commit", committed)
        }
        return true
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        schedule()
    }

    override fun onWindowFocusChanged(hasWindowFocus: Boolean) {
        super.onWindowFocusChanged(hasWindowFocus)
        if (!hasWindowFocus) cancelGesture() else schedule()
    }

    override fun onDetachedFromWindow() {
        cancelGesture()
        removeCallbacks(frame)
        scheduled = false
        super.onDetachedFromWindow()
    }

    fun dispose() {
        removeCallbacks(frame)
        lens.dispose()
    }
}
