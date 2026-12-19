// Android input path for GlassSwipeListRow.vue. Liquid Glass UI, MIT.
// Only the final open state crosses the UTS bridge. The lane and card travel
// together, including when a finger catches an unfinished settling animation.
package uts.sdk.modules.liquidGlass

import android.animation.ValueAnimator
import android.content.Context
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.animation.PathInterpolator
import kotlin.math.*

class SwipeTouch(ctx:Context, private val change:(Boolean)->Unit) : View(ctx) {
    private val dp=resources.displayMetrics.density
    private val curve=PathInterpolator(.2f,.8f,.25f,1f)
    private var track:View?=null
    private var card:View?=null
    private var glass:GlassTexture?=null
    private var tween:ValueAnimator?=null
    private var open=false
    private var pointer=-1
    private var originX=0f
    private var originY=0f
    private var start=0f
    private var extreme=0f
    private var dragging=false
    private var direction=false
    private var toggle=false
    private val reveal get()=min(108*dp,max(0f,width-56*dp))
    private val pressure=Spring()
    private var tick=0L
    private var disposed=false

    init {
        isFocusable=true
        isClickable=true
    }

    fun bind(row:View?, face:View?, expanded:Boolean, description:String) {
        contentDescription=description
        if (row==null || face==null) return
        if (track!==row || card!==face) {
            track=row
            card=face
            glass=null
            open=expanded
            applyOffset(if (expanded) reveal else 0f)
        } else if (expanded!=open) settle(expanded)
    }

    private fun findGlass(v:View):GlassTexture? {
        if (v is GlassTexture) return v
        if (v is ViewGroup) for (i in 0 until v.childCount) {
            val g=findGlass(v.getChildAt(i))
            if (g!=null) return g
        }
        return null
    }

    private fun applyOffset(x:Float) {
        val row=track ?: return
        if (row.translationX == -x) return
        row.translationX=-x
        // Like followGlass(track), update only the moving card's source crop.
        if (glass==null) glass=card?.let { findGlass(it) }
        glass?.onScrollChanged()
    }

    private fun settle(next:Boolean) {
        open=next
        tween?.cancel()
        val from=-(track?.translationX ?: 0f)
        val to=if (next) reveal else 0f
        if (!motionEnabled() || !isShown || abs(from-to)<.5f) {
            applyOffset(to)
            return
        }
        tween=ValueAnimator.ofFloat(from,to).also { a ->
            a.duration=220
            a.interpolator=curve
            a.addUpdateListener { applyOffset(it.animatedValue as Float) }
            a.start()
        }
    }

    private val swell=object:Runnable {
        override fun run() {
            if (disposed || !isAttachedToWindow) return
            val now=System.nanoTime()
            val dt=if (tick==0L) 1f/120 else ((now-tick)*1e-9f).coerceIn(0f,.05f)
            val moving=pressure.step(if(pointer>=0) 1f else 0f,GlassDefaults.pressOmega,GlassDefaults.pressZeta,dt)
            val scale=1+pressure.x*min(.08f,12*dp/max(width,1))
            card?.scaleX=scale
            card?.scaleY=scale
            tick=if(moving) now else 0L
            if (moving) postOnAnimation(this)
        }
    }

    private fun press() {
        removeCallbacks(swell)
        if (motionEnabled()) postOnAnimation(swell)
        else { card?.scaleX=1f; card?.scaleY=1f }
    }

    private fun move(e:MotionEvent) {
        val dx=e.rawX-originX
        if (!dragging) {
            val dy=abs(e.rawY-originY)
            if (abs(dx)<=dy) {
                if (dy>=8*dp) finish(false)
                return
            }
            if (abs(dx)<8*dp) return
            dragging=true
            direction=dx<0
            parent?.requestDisallowInterceptTouchEvent(true)
            tween?.cancel()
        }
        val x=(start-dx).coerceIn(0f,reveal)
        if (abs(x-extreme)>=16*dp) direction=x>extreme
        extreme=if (direction) max(extreme,x) else min(extreme,x)
        applyOffset(x)
    }

    private fun finish(commit:Boolean) {
        if (pointer<0) return
        pointer=-1
        press()
        if (dragging) {
            parent?.requestDisallowInterceptTouchEvent(false)
            dragging=false
            val target=if (commit) direction else open
            val changed=target!=open
            settle(target)
            if (changed) change(target)
        } else if (commit && toggle) performClick()
    }

    override fun onTouchEvent(e:MotionEvent):Boolean {
        if (disposed || track==null) return false
        when(e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                pointer=e.getPointerId(0)
                originX=e.rawX
                originY=e.rawY
                start=-(track?.translationX ?: 0f)
                extreme=start
                toggle=e.x>=width-56*dp
                press()
            }
            MotionEvent.ACTION_MOVE -> if (pointer==e.getPointerId(0)) move(e)
            MotionEvent.ACTION_UP -> if (pointer==e.getPointerId(0)) {
                if (!dragging) move(e)
                finish(true)
            }
            MotionEvent.ACTION_CANCEL, MotionEvent.ACTION_POINTER_DOWN -> finish(false)
        }
        return true
    }

    override fun performClick():Boolean {
        super.performClick()
        if (!disposed) change(!open)
        return true
    }

    override fun onSizeChanged(w:Int,h:Int,oldW:Int,oldH:Int) {
        if (open && !dragging) applyOffset(reveal)
    }

    override fun onDetachedFromWindow() {
        finish(false)
        tween?.cancel()
        removeCallbacks(swell)
        pressure.reset(0f)
        tick=0L
        card?.scaleX=1f
        card?.scaleY=1f
        applyOffset(if (open) reveal else 0f)
        super.onDetachedFromWindow()
    }

    fun dispose() {
        disposed=true
        tween?.cancel()
        removeCallbacks(swell)
        glass=null
        card=null
        track=null
    }
}
