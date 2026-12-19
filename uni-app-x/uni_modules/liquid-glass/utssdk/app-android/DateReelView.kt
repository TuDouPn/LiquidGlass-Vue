// Android date-only port of upstream/date-reel.ts and GlassReelColumn.vue.
// Liquid Glass UI, MIT. See LICENSE.upstream.
package uts.sdk.modules.liquidGlass

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.os.Build
import android.view.MotionEvent
import android.view.View
import java.util.Calendar
import java.util.GregorianCalendar
import kotlin.math.*
import uts.sdk.modules.liquidGlass.GlassDefaults as D

class DateReelView(context: Context, private val commit: (String) -> Unit) : View(context) {
    private val dp = resources.displayMetrics.density
    private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER }
    private val currentYear = Calendar.getInstance()[Calendar.YEAR]
    private val values = intArrayOf(currentYear, 1, 1)
    private var days = 31
    private var active = -1
    private var pointer = -1
    private var startY = 0f
    private var startPos = 0f
    private val trail = ArrayDeque<Pair<Float, Long>>()
    private val drum = Spring()
    private var target = 0f
    private var rate = 0f
    private var previous = 0L

    fun setDate(date: String) {
        val parts = date.split("-").mapNotNull { it.toIntOrNull() }
        if (parts.size != 3) return
        stop()
        for (i in 0..2) values[i] = parts[i]
        normalize()
        invalidate()
    }

    private fun normalize() {
        days = GregorianCalendar(values[0], values[1]-1, 1).getActualMaximum(Calendar.DAY_OF_MONTH)
        values[2] = values[2].coerceIn(1, days)
    }

    private fun entry(column: Int, i: Int): Int {
        if (column == 0) return i.coerceIn(currentYear-100, currentYear+20)
        val count = if (column == 1) 12 else days
        return ((i-1) % count + count) % count + 1
    }

    override fun onDraw(canvas: Canvas) {
        val mid = height/2f
        val half = D.row*dp/2
        val radius = D.reelRadius*D.row*dp
        ink.color = 0x0d000000
        canvas.drawRoundRect(0f,mid-half,width.toFloat(),mid+half,12*dp,12*dp,ink)
        for (column in 0..2) {
            val pos = if (column == active) drum.x else values[column].toFloat()
            val base = pos.roundToInt()
            for (i in base-5..base+5) {
                val theta = (i-pos)*D.angle
                if (abs(theta) >= PI/2-0.001) continue
                val value = entry(column, i)
                if (column == 0 && value != i) continue
                val c = cos(theta)
                val p = D.depth/(D.depth+1-c)
                val y = mid+radius*sin(theta)
                val x = width * (column+0.5f)/3
                val text = if (column == 1) value.toString()+"月" else value.toString()
                // As on the web, clip a second, larger drum to the highlight.
                for (band in 0..1) {
                    if (band == 1 && abs(i-pos) > 1) continue
                    canvas.save()
                    if (band == 1) canvas.clipRect(0f,mid-half,width.toFloat(),mid+half)
                    else if (abs(i-pos) < 0.5f) {
                        if (y < mid) canvas.clipRect(0f,0f,width.toFloat(),mid-half)
                        else canvas.clipRect(0f,mid+half,width.toFloat(),height.toFloat())
                    }
                    ink.color = if (band == 1) 0xff162f34.toInt() else 0xff506b6b.toInt()
                    ink.alpha = if (band == 1) 255 else (255*c.pow(D.fade)).roundToInt()
                    ink.textSize = (if (band == 1) 23f else 20f)*dp
                    ink.isFakeBoldText = band == 1
                    canvas.translate(x,y)
                    canvas.scale(p,p*c)
                    canvas.drawText(text,0f,-(ink.descent()+ink.ascent())/2,ink)
                    canvas.restore()
                }
            }
        }
    }

    override fun onTouchEvent(e: MotionEvent): Boolean {
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val selected = (e.x*3/width).toInt().coerceIn(0,2)
                if (active != selected) drum.reset(values[selected].toFloat())
                active = selected
                pointer = e.getPointerId(0)
                startY = e.y
                startPos = drum.x
                trail.clear()
                trail.addLast(e.y to e.eventTime)
                removeCallbacks(frame)
                parent?.requestDisallowInterceptTouchEvent(true)
            }
            MotionEvent.ACTION_MOVE -> {
                val index = e.findPointerIndex(pointer)
                if (index < 0) return true
                val y = e.getY(index)
                val raw = startPos+(startY-y)/(D.drag*dp)
                val limit = if (active == 0) raw.coerceIn(currentYear-100f,currentYear+20f) else raw
                val extra = raw-limit
                drum.reset(limit+sign(extra)*3f*(1-1/(1+abs(extra)/6)))
                trail.addLast(y to e.eventTime)
                while (trail.size > 1 && e.eventTime-trail.first().second >= 60) trail.removeFirst()
                invalidate()
            }
            MotionEvent.ACTION_UP -> {
                if (pointer < 0) return true
                parent?.requestDisallowInterceptTouchEvent(false)
                pointer = -1
                val first = trail.first()
                val last = trail.last()
                val span = (last.second-first.second)*0.001f
                val v = if (span > 0.004f && e.eventTime-last.second < 60)
                    (first.first-last.first)/(D.drag*dp*span) else 0f
                val tap = abs(e.y-startY) < 5*dp
                val next = if (tap) drum.x + (e.y-height/2)/(D.row*dp)
                    else drum.x + if (abs(v) > 0.5f) v/D.friction else 0f
                target = (if (active == 0) entry(0,next.roundToInt()) else next.roundToInt()).toFloat()
                val glide = v/(target-drum.x)
                rate = if (!tap && glide > 1 && glide < 8) glide else 0f
                drum.v = v
                previous = System.nanoTime()
                postOnAnimation(frame)
            }
            MotionEvent.ACTION_CANCEL, MotionEvent.ACTION_POINTER_DOWN -> stop()
        }
        return true
    }

    private val frame = object : Runnable {
        override fun run() {
            if (active < 0) return
            val now = System.nanoTime()
            val dt = ((now-previous)*1e-9f).coerceIn(0f,0.05f)
            previous = now
            val moving = if (Build.VERSION.SDK_INT >= 26 && !ValueAnimator.areAnimatorsEnabled()) false
                else if (rate > 0) {
                    val left = (target-drum.x)*exp(-rate*dt)
                    drum.x = target-left
                    abs(left) > 0.002f
                } else drum.step(target,D.reelOmega,D.reelZeta,dt)
            if (moving) postOnAnimation(this)
            else {
                values[active] = entry(active, target.toInt())
                active = -1
                normalize()
                commit(values.joinToString("-") { it.toString().padStart(2,'0') })
            }
            invalidate()
        }
    }

    fun stop() {
        if (pointer >= 0) parent?.requestDisallowInterceptTouchEvent(false)
        active = -1
        pointer = -1
        removeCallbacks(frame)
        invalidate()
    }
    override fun onDetachedFromWindow() {
        stop()
        super.onDetachedFromWindow()
    }
}
