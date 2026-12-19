// Native gesture and drawing adapter for GlassSlideToConfirm.vue. The same
// springs drive the finger, trailing fill, membrane, collapse and mark.
package uts.sdk.modules.liquidGlass

import android.content.Context
import android.graphics.*
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import kotlin.math.*

class ConfirmView(ctx:Context,private val confirm:()->Unit):FrameLayout(ctx) {
    private val dp=resources.displayMetrics.density
    private val d=40*dp
    private val pad=4*dp
    private val h=d+2*pad
    private val travel get()=max(1f,width-h)
    private val x=Spring()
    private val tail=Spring()
    private val swell=Spring()
    private val press=Spring()
    private val collapse=Spring()
    private val morph=Spring()
    private val popX=Spring()
    private val popY=Spring()
    private var finger=-1
    private var grab=0f
    private var goal=0f
    private var locked=false
    private var arrived=false
    private var reopening=false
    private var homing=false
    private var hint=false
    private var nudged=false
    private var queued=false
    private var hold=false
    private var threshold=0.9f
    private var last=0L
    private var began=0L
    private var phase="idle"
    private var label=""
    private var success=""
    private var shimmer=0f
    private var shown=false
    private val trail=ArrayDeque<Pair<Float,Long>>()
    private val shape=Path()
    private val pen=Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textSize=14*dp
        typeface=Typeface.create("sans-serif-medium",Typeface.NORMAL)
        strokeJoin=Paint.Join.ROUND
        strokeCap=Paint.Cap.ROUND
    }
    private val rail=object:View(ctx) {
        override fun onDraw(canvas:Canvas) { drawRail(canvas) }
    }
    private val lens=GlassTexture(ctx,"button") {}
    private val mark=object:View(ctx) {
        override fun onDraw(canvas:Canvas) {
            val k=morph.x
            pen.color=if (k>0.45f) Color.WHITE else 0xff171717.toInt()
            pen.style=Paint.Style.STROKE
            pen.strokeWidth=2.5f
            canvas.save()
            canvas.translate(width/2f,height/2f)
            canvas.scale(0.75f*dp,0.75f*dp)
            canvas.translate(-12f,-12f)
            shape.rewind()
            shape.moveTo(9.5f-5*k,5.5f+7.25f*k)
            shape.lineTo(16-5.5f*k,12+6.75f*k)
            shape.lineTo(9.5f+10*k,18.5f-13.25f*k)
            canvas.drawPath(shape,pen)
            if (phase=="pending" && collapse.x>0.6f) {
                canvas.drawArc(-1f,-1f,25f,25f,shimmer*900f,260f,false,pen)
            }
            canvas.restore()
        }
    }
    init {
        isFocusable=true
        isClickable=true
        clipChildren=false
        addView(rail,LayoutParams(-1,-1))
        for (child in listOf(lens,mark)) {
            addView(child,LayoutParams(d.roundToInt(),d.roundToInt(),android.view.Gravity.CENTER_VERTICAL))
        }
        lens.setSource(rail)
    }
    private val nudge=Runnable {
        if (isShown && hint && !nudged && isEnabled && !locked && motionEnabled()) {
            nudged=true
            x.v=8*d
            wake()
        }
    }
    fun configure(title:String,completed:String,disabled:Boolean,active:Boolean,limit:Float,state:String) {
        isEnabled=!disabled
        alpha=if (disabled) 0.4f else 1f
        label=title
        success=completed
        threshold=limit.coerceIn(0f,1f)
        contentDescription=if (state=="success") completed else title
        if (!active || disabled) cancel()
        if (active!=hint || disabled) {
            removeCallbacks(nudge)
            began=System.nanoTime()
        }
        hint=active
        if (hint && !disabled && !nudged) { removeCallbacks(nudge); postDelayed(nudge,620) }
        if (state=="idle" && phase!="idle") { reopening=true; arrived=false }
        phase=state
        wake()
    }
    private fun drawRail(c:Canvas) {
        val mid=height/2f
        val r=d/2
        val p=(x.x/travel).coerceIn(0f,1f)
        val off=collapse.x*travel
        val left=h/2+off
        val head=max(left,x.x+h/2)
        val back=max(left,tail.x+h/2)
        val v=(abs(x.v)/(22*d)).coerceIn(0f,1f)
        val swellBy=0.043f*d*swell.x
        val baseline=mid-(pen.ascent()+pen.descent())/2
        val bulge=1.35f*r*(1+0.8f*v)
        pen.style=Paint.Style.FILL
        pen.color=0x0f000000
        c.drawRoundRect(off,mid-h/2,width.toFloat(),mid+h/2,h/2,h/2,pen)
        if (swellBy>0.1f) {
            for (sign in listOf(-1,1)) {
                val edge=mid+sign*h/2
                shape.rewind()
                shape.moveTo(max(left,head-bulge),edge)
                shape.quadTo(head,edge+2*sign*swellBy,min(width-h/2,head+bulge),edge)
                c.drawPath(shape,pen)
            }
        }
        val tx=(width+h-pen.measureText(label))/2-12*dp*p
        if (off<width-h) {
            c.save()
            c.clipRect(off,0f,width.toFloat(),height.toFloat())
            pen.color=if (hint && isEnabled) 0xffa3a3a3.toInt() else 0xff525252.toInt()
            val center=tx+pen.measureText(label)*(shimmer*1.5f-0.25f)
            val spread=max(2,label.length*2)*dp
            if (hint && isEnabled && motionEnabled()) pen.shader=LinearGradient(center-spread,0f,center+spread,0f,
                intArrayOf(0xffa3a3a3.toInt(),Color.BLACK,0xffa3a3a3.toInt()),null,Shader.TileMode.CLAMP)
            c.drawText(label,tx,baseline,pen)
            pen.shader=null
            c.restore()
        }
        val neck=min(0.74f*r,abs(head-back)*0.2f)
        val end=max(back,head)
        val base=min(back,head)
        val bridge=(end+base)/2
        val radius=r+swellBy*0.8f
        shape.rewind()
        shape.moveTo(left,mid-radius)
        shape.lineTo(base,mid-radius)
        shape.cubicTo(bridge,mid-radius+neck,bridge,mid-radius+neck,end,mid-radius)
        shape.arcTo(end-radius,mid-radius,end+radius,mid+radius,-90f,180f,false)
        shape.cubicTo(bridge,mid+radius-neck,bridge,mid+radius-neck,base,mid+radius)
        shape.lineTo(left,mid+radius)
        shape.arcTo(left-radius,mid-radius,left+radius,mid+radius,90f,180f,false)
        shape.close()
        pen.color=0xff3291ff.toInt()
        pen.alpha=(255*max((x.x/(6*dp)).coerceIn(0f,1f),collapse.x)).roundToInt().coerceIn(0,255)
        c.drawPath(shape,pen)
        c.save()
        c.clipPath(shape)
        pen.color=Color.WHITE
        c.drawText(label,tx,baseline,pen)
        c.restore()
        if (collapse.x>0.05f) {
            pen.color=0xff171717.toInt()
            pen.alpha=(255*collapse.x).roundToInt().coerceIn(0,255)
            c.drawText(if (phase=="pending") "" else success,off-12*dp-pen.measureText(success),baseline,pen)
        }
    }
    private fun wake() {
        if (queued || !isAttachedToWindow || windowVisibility!=VISIBLE) return
        queued=true
        postOnAnimation(frame)
    }
    private val frame=Runnable {
        queued=false
        val now=System.nanoTime()
        val dt=if (last==0L) 1f/120 else ((now-last)*1e-9f).coerceIn(0f,0.05f)
        val reduced=!motionEnabled()
        if (hold) {
            goal+=travel*dt/0.9f
            if (goal>=travel) commit()
        }
        val following=finger>=0 || hold
        val target=if (locked) travel else if (goal<0) pad*goal/(d/2-goal) else min(goal,travel)
        var moving=false
        fun step(s:Spring,g:Float,o:Float,z:Float) {
            if (reduced) s.reset(g) else if (s.step(g,o,z,dt)) moving=true
        }
        step(x,target,if (following) 40f else if (homing) 22f else 14f,if (following) 0.999f else 0.75f)
        step(tail,x.x,17f,0.8f)
        step(swell,if (following) 1f else 0f,24f,0.32f)
        step(press,if (following || abs(x.x-target)>0.06f*d) 1f else 0f,16f,0.6f)
        if (locked && !arrived && !reopening && abs(x.x-travel)<=0.06f*d) {
            arrived=true
            confirm()
        }
        step(collapse,if (arrived) 1f else 0f,13.4f,1f)
        if (reopening && collapse.x<0.09f) {
            reopening=false
            locked=false
            goal=0f
            homing=true
            moving=true
        }
        val successNow=phase=="success" && collapse.x>=0.99f
        if (successNow && !shown) { popX.v+=29f; popY.v+=18.7f }
        shown=successNow
        step(morph,if (successNow) 1f else 0f,20f,1f)
        step(popX,0f,20f,0.65f)
        step(popY,0f,17f,0.6f)
        val speed=(abs(x.v)/(22*d)).coerceIn(0f,1f)
        val squash=if (following) 0f else min(0.2f,1.15f*max(0f,-x.x)/d)
        val grow=1+0.12f*press.x
        val shift=pad+max(-pad,x.x)
        for (v in listOf(lens,mark)) {
            v.translationX=shift
            v.scaleX=(1+0.2f*speed)*(1-squash)*(1+0.12f*popX.x)*grow
            v.scaleY=(1-0.12f*speed)*(1+squash*0.6f)*(1+0.12f*popY.x)*grow
        }
        val pc=press.x.coerceIn(0f,1f)
        shimmer=((now-began)%2000000000L)/2000000000f
        rail.invalidate()
        mark.invalidate()
        lens.alpha=1-morph.x
        lens.updateLens(GlassParams(radius=20f,tint=1-pc,blur=0f,press=pc,confirm=true))
        if (moving || following) lens.refresh()
        val next=moving || hold || (hint && isEnabled && !reduced && isShown && (!locked || phase=="pending"))
        last=if (next) now else 0L
        if (next) wake()
    }
    private fun cancel() {
        if (finger>=0) parent?.requestDisallowInterceptTouchEvent(false)
        finger=-1
        hold=false
        if (!locked) goal=0f
        wake()
    }
    private fun commit() { locked=true; cancel() }
    override fun onTouchEvent(e:MotionEvent):Boolean {
        if (!isEnabled || locked) return false
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                if (e.x !in (pad+x.x-10*dp)..(pad+x.x+d+10*dp)) return false
                nudged=true
                homing=false
                finger=e.getPointerId(0)
                grab=e.x-x.x
                goal=x.x
                trail.clear()
                trail.addLast(goal to e.eventTime)
                parent?.requestDisallowInterceptTouchEvent(true)
            }
            MotionEvent.ACTION_CANCEL -> cancel()
            MotionEvent.ACTION_POINTER_UP -> if (e.getPointerId(e.actionIndex)==finger) cancel()
            MotionEvent.ACTION_MOVE,MotionEvent.ACTION_UP -> {
                val index=e.findPointerIndex(finger)
                if (index<0) return true
                goal=e.getX(index)-grab
                trail.addLast(goal to e.eventTime)
                while (trail.size>2 && e.eventTime-trail.first().second>80) trail.removeFirst()
                if (e.actionMasked==MotionEvent.ACTION_UP) {
                    val first=trail.first()
                    val ms=e.eventTime-first.second
                    val speed=if (ms in 1..160) (goal-first.first)/dp/ms else 0f
                    if (goal/travel>=threshold || (goal/travel>=0.5f && speed>=0.6f)) commit() else cancel()
                }
            }
        }
        wake()
        return true
    }
    override fun onKeyDown(key:Int,event:KeyEvent):Boolean {
        if (locked || !isEnabled || finger>=0) return false
        when(key) {
            KeyEvent.KEYCODE_SPACE,KeyEvent.KEYCODE_ENTER -> hold=true
            KeyEvent.KEYCODE_DPAD_LEFT,KeyEvent.KEYCODE_DPAD_DOWN -> goal-=0.1f*travel
            KeyEvent.KEYCODE_DPAD_RIGHT,KeyEvent.KEYCODE_DPAD_UP -> goal+=0.1f*travel
            KeyEvent.KEYCODE_PAGE_UP -> goal+=0.25f*travel
            KeyEvent.KEYCODE_PAGE_DOWN -> goal-=0.25f*travel
            KeyEvent.KEYCODE_MOVE_HOME -> goal=0f
            KeyEvent.KEYCODE_MOVE_END -> goal=travel
            else -> return super.onKeyDown(key,event)
        }
        nudged=true
        goal=max(0f,goal)
        if (goal>=travel*0.999f) commit()
        wake()
        return true
    }
    override fun onKeyUp(key:Int,event:KeyEvent):Boolean {
        if (hold) { cancel(); return true }
        return super.onKeyUp(key,event)
    }
    override fun onAttachedToWindow() { super.onAttachedToWindow(); wake() }
    override fun onWindowFocusChanged(focus:Boolean) {
        super.onWindowFocusChanged(focus)
        if (!focus) cancel() else wake()
    }
    override fun onDetachedFromWindow() {
        cancel()
        removeCallbacks(nudge)
        removeCallbacks(frame)
        queued=false
        super.onDetachedFromWindow()
    }
    fun dispose() { removeCallbacks(nudge); removeCallbacks(frame); lens.dispose() }
}
