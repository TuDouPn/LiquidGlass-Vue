// GlassBadge.vue and GlassCounter.vue on Android. Only the ink texture changes
// while the badge travels. The stationary background is retained by GlassTexture.
package uts.sdk.modules.liquidGlass

import android.content.Context
import android.graphics.*
import android.os.Build
import android.view.View
import android.widget.FrameLayout
import kotlin.math.*

internal fun motionEnabled() = Build.VERSION.SDK_INT<26 || android.animation.ValueAnimator.areAnimatorsEnabled()

class MotionText(ctx:Context, private val badge:Boolean):FrameLayout(ctx) {
    private val dp=resources.displayMetrics.density
    private val ink=Paint(Paint.ANTI_ALIAS_FLAG).apply {
        isFakeBoldText=true
        color=if (badge) Color.WHITE else 0xff162f34.toInt()
        textSize=(if (badge) 15 else 14)*dp
    }
    private val surface=object:View(ctx) {
        override fun onDraw(canvas:Canvas) {
            canvas.drawColor(0xff3a8f88.toInt())
        }
    }
    private var fallback=true
    private val glass=if (badge) GlassTexture(ctx,"button") { state ->
        fallback=state!="GLES 3.0"
        invalidate()
    } else null
    private var text=""
    private var mode="once"
    private var speed=0.4f
    private var tile:Bitmap?=null
    private var offset=0f
    private var rate=1f
    private var last=0L
    private var done=false
    private var value=0.0
    private class Drum(val digit:Int,var pos:Float,var from:Float,val target:Float,val start:Long,val duration:Float) {
        fun advance(now:Long):Boolean {
            val t=if (duration<=0) 1f else ((now-start)*1e-6f/duration).coerceIn(0f,1f)
            pos=target+(from-target)*(1-t).pow(3)
            return t<1f
        }
    }
    private var drums=mutableMapOf<Int,Drum>()
    init {
        if (glass!=null) {
            addView(surface,LayoutParams(-1,-1))
            surface.alpha=0f
            addView(glass,LayoutParams(-1,-1))
            glass.setSource(surface)
        }
    }
    fun configure(label:String, number:Double, option:String, velocity:Float) {
        if (badge) {
            if (text==label && option==mode && speed==velocity) return
            text=label
            mode=option
            speed=velocity
            offset=0f
            done=false
            last=0L
            bake()
        } else {
            val now=System.nanoTime()
            val direction=if (number<value) -1 else 1
            val next=mutableMapOf<Int,Drum>()
            var place=0
            for (c in label.reversed()) {
                val digit=c.digitToIntOrNull() ?: continue
                val prev=drums[place]
                if (prev==null || !motionEnabled() || !isShown) {
                    next[place]=Drum(digit,digit.toFloat(),0f,digit.toFloat(),now,0f)
                } else if (prev.digit==digit) next[place]=prev
                else {
                    val moving=prev.advance(now)
                    val from=if (moving) prev.pos else prev.digit.toFloat()
                    val steps=((digit-from)*direction%10+10)%10
                    val distance=if (moving && steps>9.5f) steps-10 else steps
                    val ms=if (moving) min(220f,75+28*abs(distance)) else 125+35*abs(distance)
                    next[place]=Drum(digit,from,from,from+distance*direction,now,ms)
                }
                place++
            }
            drums=next
            value=number
            text=label
            ink.textSize=velocity*dp
        }
        contentDescription=text
        invalidate()
    }

    override fun onSizeChanged(w:Int,h:Int,oldW:Int,oldH:Int) {
        super.onSizeChanged(w,h,oldW,oldH)
        if (badge) bake()
    }
    private fun bake() {
        if (width<=0 || height<=0) return
        val still=mode=="still" || !motionEnabled() || speed==0f
        val period=if (still) width else ceil(ink.measureText(text)+12*dp).toInt().coerceIn(1,4096)
        val img=Bitmap.createBitmap(period,height,Bitmap.Config.ARGB_8888)
        val c=Canvas(img)
        c.scale(1f,-1f,0f,height/2f)
        val x=if (still) (width-ink.measureText(text))/2 else 6*dp
        c.drawText(text,x,(height-ink.ascent()-ink.descent()+dp)/2,ink)
        if (!still) {
            c.drawRect(0f,height/2-1.5f*dp,2*dp,height/2+2.5f*dp,ink)
            c.drawRect(period-2*dp,height/2-1.5f*dp,period.toFloat(),height/2+2.5f*dp,ink)
        }
        tile=img
        done=still
        invalidate()
    }

    override fun dispatchDraw(c:Canvas) {
        super.dispatchDraw(c)
        if (!isShown) return
        val now=System.nanoTime()
        if (badge) {
            val image=tile ?: return
            if (!done) {
                val dt=if (last==0L) 0f else ((now-last)*1e-9f).coerceIn(0f,0.05f)
                rate+=((if (isHovered) 3.5f else 1f)-rate)*min(1f,dt*1.6f)
                offset+=dt*speed*rate
                if (abs(offset)>=1f && mode=="once") { offset=0f; done=true }
                last=now
                if (!done) postInvalidateOnAnimation()
            }
            glass?.ink(image,offset%1)
            if (fallback) {
                ink.color=0xff3a8f88.toInt()
                c.drawRoundRect(0f,0f,width.toFloat(),height.toFloat(),height/2f,height/2f,ink)
                ink.color=Color.WHITE
                c.drawText(text,6*dp,(height-ink.ascent()-ink.descent())/2,ink)
            }
            return
        }
        var x=width.toFloat()
        var place=0
        var running=false
        val baseline=(height-ink.ascent()-ink.descent())/2
        for (i in text.indices.reversed()) {
            val ch=text[i]
            x-=ink.measureText(text,i,i+1)
            if (!ch.isDigit()) { c.drawText(text,i,i+1,x,baseline,ink); continue }
            val drum=drums[place++] ?: continue
            running=drum.advance(now) || running
            val base=floor(drum.pos).toInt()
            for (j in 0..1) {
                val glyph=((base+j)%10+10)%10
                c.drawText("0123456789",glyph,glyph+1,x,baseline+height*(base+j-drum.pos),ink)
            }
        }
        if (running) postInvalidateOnAnimation()
    }
    fun dispose() { glass?.dispose(); tile=null }
}
