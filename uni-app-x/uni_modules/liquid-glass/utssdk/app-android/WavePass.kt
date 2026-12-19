// Android GLES driver for glass-wave-renderer.ts and the centre path of
// glass-wave-model.ts (Distortion Waves, Jakub Antalik, MIT, notice in WaveStyle.kt).
package uts.sdk.modules.liquidGlass

import android.graphics.Bitmap
import android.graphics.RectF
import android.opengl.GLES30.*
import android.opengl.GLUtils
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.*
import uts.sdk.modules.liquidGlass.WaveStyle as S

internal class WavePass(private val w: Int, private val h: Int, private val scene: Transition) {
    private val k = sqrt(scene.width * scene.height / (393f*852f)).coerceIn(0.6f,2.2f)
    private val vw = scene.width / k
    private val vh = scene.height / k
    private val cx = scene.rect.centerX() / k
    private val cy = scene.rect.centerY() / k
    private val start = min(scene.rect.width(),scene.rect.height()) / (2*k)
    private val reach = hypot(max(cx,vw-cx), max(cy,vh-cy))
    private val crossing = reach + S.swell + S.cover
    private val f = FloatArray(19)
    private val lumps = FloatArray(21)
    private val textures = IntArray(7)
    private val framebuffer = IntArray(1)
    private val dots = IntArray(1)
    private val positions = ByteBuffer.allocateDirect(S.particles.size/11*12).order(ByteOrder.nativeOrder()).asFloatBuffer()
    private var program = 0
    private var particle = 0
    private var blur = 0
    private var copy = 0
    private val ids = mutableMapOf<String,Int>()
    private fun id(name:String) = ids.getOrPut(name) { glGetUniformLocation(program,name) }
    private fun put(name:String, v:Float) = glUniform1f(id(name),v)
    private fun flag(name:String, yes:Boolean) = glUniform1i(id(name),if (yes) 1 else 0)
    private fun bind(index:Int, mip:Boolean=false) {
        glBindTexture(GL_TEXTURE_2D,textures[index])
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,if (mip) GL_LINEAR_MIPMAP_LINEAR else GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE)
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE)
    }
    private fun target(i:Int) {
        glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, textures[i],0)
        check(glCheckFramebufferStatus(GL_FRAMEBUFFER)==GL_FRAMEBUFFER_COMPLETE)
    }
    private fun picture(index:Int, image:Bitmap) {
        bind(index,true)
        GLUtils.texImage2D(GL_TEXTURE_2D,0,image,0)
        glGenerateMipmap(GL_TEXTURE_2D)
        for (i in 1..2) {
            if (i==2 && S.blur<=S.near) break
            val sigma = max(S.near, if (i==1) 0f else S.blur) * image.width/vw
            val factor = max(1,(sigma/5).roundToInt())
            val dw = max(1,(image.width.toFloat()/factor).roundToInt())
            val dh = max(1,(image.height.toFloat()/factor).roundToInt())
            for (j in intArrayOf(index+i,6)) {
                bind(j)
                glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,dw,dh,0,GL_RGBA,GL_UNSIGNED_BYTE,null)
            }
            glViewport(0,0,dw,dh)
            target(index+i)
            glBindTexture(GL_TEXTURE_2D,textures[index])
            glUseProgram(copy)
            glUniform1f(glGetUniformLocation(copy,"uLod"),log2(factor.toFloat()))
            glDrawArrays(GL_TRIANGLES,0,3)
            glUseProgram(blur)
            glUniform1f(glGetUniformLocation(blur,"uSigma"),max(0.01f,sigma/factor))
            val step = glGetUniformLocation(blur,"uStep")
            target(6)
            glBindTexture(GL_TEXTURE_2D,textures[index+i])
            glUniform2f(step,1f/dw,0f)
            glDrawArrays(GL_TRIANGLES,0,3)
            target(index+i)
            glBindTexture(GL_TEXTURE_2D,textures[6])
            glUniform2f(step,0f,1f/dh)
            glDrawArrays(GL_TRIANGLES,0,3)
        }
    }

    fun setup(renderer: GlassRenderer) {
        program = renderer.link(S.MAIN_FRAG)
        particle = renderer.link(S.DOT_FRAG, S.DOT_VERT)
        copy = renderer.link(S.COPY_FRAG)
        blur = renderer.link(S.BLUR_FRAG)
        glGenBuffers(1,dots,0)
        glGenTextures(7,textures,0)
        glGenFramebuffers(1,framebuffer,0)
        glActiveTexture(GL_TEXTURE0)
        glBindFramebuffer(GL_FRAMEBUFFER,framebuffer[0])
        picture(0,scene.before)
        picture(3,scene.after)
        glBindFramebuffer(GL_FRAMEBUFFER,0)
        glUseProgram(program)
        for ((i,name) in listOf("uC0","uC1","uC2","uR0","uR1","uR2").withIndex()) glUniform1i(id(name),i)
        glUniform2f(id("uSize"),vw,vh)
        glUniform2f(id("uPx"),w.toFloat(),h.toFloat())
        flag("uLive",true)
        flag("uSame",false)
        flag("uRound",true)
        flag("uCarryOld",true)
        put("uFloor",0f)
        put("uRelease",S.cover + S.swell + 12)
        put("uAmplitude",S.amplitude)
        put("uLensWidth",S.lensWidth)
        put("uAberration",S.aberration)
        put("uBlurAhead",S.blurAhead)
        put("uBlurBehind",S.blurBehind)
        put("uNear",S.near)
        glUniform3fv(id("uPal[0]"),S.colors.size/3,S.colors,0)
        glUniform1i(id("uPalCount"),S.colors.size/3)
        glUniform3fv(id("uAhead"),1,S.ahead,0)
        glUniform3fv(id("uBehind"),1,S.behind,0)
        put("uLead",S.lead)
        put("uTail",S.tail)
        put("uStrength",S.strength)
        put("uRimWidth",S.rimWidth)
        put("uRimSoftness",S.rimSoftness)
        put("uCorner",S.cornerRadius)
        put("uUneven",S.rimUnevenness)
        put("uPulse",S.rimPulse)
        put("uHairW",S.hairlineWidth/sqrt(k))
        put("uHairO",S.hairlineOpacity)
        put("uHairWhite",S.hairlineWhite)
        put("uLight",1f)
    }

    private fun smooth(a:Float,b:Float,x:Float):Float {
        val t = ((x-a)/(b-a)).coerceIn(0f,1f)
        return t*t*(3-2*t)
    }
    private fun bezier(x:Float,rim:Boolean=false):Float {
        if (x<=0f || x>=1f) return x.coerceIn(0f,1f)
        fun cubic(p:Float,a:Float,b:Float):Float {
            val q = 1-p
            return 3*q*q*p*a+3*q*p*p*b+p*p*p
        }
        var lo = 0f
        var hi = 1f
        repeat(24) {
            val m = (lo+hi)/2
            if (cubic(m,if (rim) 0.42f else 0.22f,if (rim) 0.58f else 0.36f)<x) lo=m else hi=m
        }
        return cubic((lo+hi)/2, if (rim) 0f else 1f,1f)
    }
    private fun waveFront(t:Float) {
        val time = t-S.anticipation
        val gathered = smooth(0f,S.anticipation,t)
        val x = (time/S.travel).coerceIn(0f,1f)
        val moved = bezier(x)
        val launch = start+max(0f,S.launchGap)
        val settle = 1-smooth(0.2f,0.55f,x)
        val clear = start-S.rimSoftness
        val span = reach+S.rimSoftness+S.swell-clear
        f[0]=cx
        f[1]=cy
        f[3]=launch + if (time<0f) S.inhale*(1-gathered) else (crossing+100-launch)*moved
        f[4]=1f
        f[5]=t
        f[6]=smooth(0f,0.05f,x)*settle
        f[7]=S.swell*smooth(0f,0.3f,moved)
        f[8]=vw
        f[9]=vh
        f[10]=S.pull*gathered*(1-smooth(0f,0.22f,time))
        f[11]=smooth(0f,0.07f,x)*settle
        f[12]=clear+span*bezier((time-S.linger)/S.rimFade,true)
        f[13]=S.rimStrength*smooth(0f,0.1f,x)*(1-smooth(0.9f,1f,t/S.total))
        f[15]=1f
        f[16]=start
        f[17]=if (time>0f) 1f else 0f
        f[18]=clear+span*bezier((time-S.linger-S.hairlineLinger)/S.hairlineFade,true)
        val perimeter = 2*(vw+vh)
        val pulse = S.rimPulse
        for (i in 0..6) {
            fun hash(a:Double,b:Double):Float {
                val v=sin(i*a+b)*43758.5453
                return (v-floor(v)).toFloat()
            }
            val a=hash(12.9898,1.3)
            val b=hash(78.233,4.1)
            val c=hash(39.425,2.7)
            val breath=(0.25f+0.3f*pulse)*sin(t*(1.1f+1.2f*a)*(1+pulse)+i*2.4f)
            lumps[i*3]=perimeter*(i+0.35f*a)/7+t*(-22+44*b)*(1+2*pulse)
            lumps[i*3+1]=perimeter/7*(0.2f+0.25f*c)
            lumps[i*3+2]=(0.2f+2.6f*b)*(1+breath)
        }
    }

    private fun particles(t:Float) {
        val flight = t-S.anticipation
        if (flight<=0f) return
        positions.clear()
        val p = S.particles
        for (i in p.indices step 11) {
            if (flight>=p[i+8]) continue
            val twinkle = 0.5f+0.5f*sin(t*p[i+6]+p[i+7])
            val alpha = (1-smooth(0.55f*p[i+8],p[i+8],flight))*p[i+10]*(0.7f+0.3f*twinkle)
            val sway = p[i+4]*sin(p[i+5]*flight+p[i+7])*min(flight/0.25f,1f)
            val dist = start+((f[3]-start)*p[i+2]+p[i+3]*flight)*S.particleSpread
            positions.put(cx+p[i]*dist-p[i+1]*sway)
            positions.put(cy+p[i+1]*dist+p[i]*sway)
            positions.put(floor(10*p[i+9]/sqrt(k))+min(0.999f,alpha))
        }
        val count = positions.position()
        if (count==0) return
        positions.flip()
        glEnable(GL_BLEND)
        glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA)
        glUseProgram(particle)
        glUniform2f(glGetUniformLocation(particle,"uSize"),vw,vh)
        glUniform1f(glGetUniformLocation(particle,"uScale"),w/vw)
        glUniform1f(glGetUniformLocation(particle,"uLight"),1f)
        glUniform1f(glGetUniformLocation(particle,"uPoint"),ceil((S.particleSize/sqrt(k)+1)*w/vw)+2)
        glBindBuffer(GL_ARRAY_BUFFER,dots[0])
        glBufferData(GL_ARRAY_BUFFER,count*4,positions,GL_DYNAMIC_DRAW)
        glEnableVertexAttribArray(0)
        glVertexAttribPointer(0,3,GL_FLOAT,false,0,0)
        glDrawArrays(GL_POINTS,0,count/3)
        glDisableVertexAttribArray(0)
        glBindBuffer(GL_ARRAY_BUFFER,0)
        glDisable(GL_BLEND)
    }

    fun draw(t:Float) {
        waveFront(t)
        glUseProgram(program)
        for (i in 0..5) {
            glActiveTexture(GL_TEXTURE0+i)
            val j = if (i%3==2 && S.blur<=S.near) i-1 else i
            glBindTexture(GL_TEXTURE_2D,textures[j])
        }
        glUniform1fv(id("uF[0]"),19,f,0)
        glUniform3fv(id("uLumps[0]"),7,lumps,0)
        flag("uContent",f[3]<=crossing)
        flag("uRevealed",t>S.anticipation)
        flag("uLens",f[6]>0f || f[10]>0f)
        put("uBlur",if (f[6]>0f) max(S.blur,S.near) else 0f)
        glDrawArrays(GL_TRIANGLES,0,3)
        particles(t)
        glActiveTexture(GL_TEXTURE0)
    }
    fun dispose() {
        glDeleteFramebuffers(1,framebuffer,0)
        glDeleteBuffers(1,dots,0)
        glDeleteTextures(7,textures,0)
    }
}
internal class Transition(val before:Bitmap,val after:Bitmap,val rect:RectF,val width:Float,val height:Float)
