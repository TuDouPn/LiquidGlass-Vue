// A single low-resolution image per window. Keep it GPU-resident and share
// the same mip chain between all visible rims, like engine.ts's around pass.
package uts.sdk.modules.liquidGlass

import android.graphics.SurfaceTexture
import android.opengl.GLES11Ext.GL_TEXTURE_EXTERNAL_OES
import android.opengl.GLES30.*
import android.os.Handler
import android.os.Looper
import android.view.Surface
import android.view.View
import android.util.Log

internal class MirrorPlane(private val w:Int, private val h:Int, private val program:Int,
                          private val worker:Handler, private val current:()->Boolean) {
    private val ui=Handler(Looper.getMainLooper())
    private val names=IntArray(2)
    private val fb=IntArray(1)
    private val matrix=FloatArray(16)
    private val image:SurfaceTexture
    private val input:Surface
    private var next:((Boolean)->Unit)?=null
    @Volatile private var closed=false
    val texture get()=names[1]
    init {
        glGenTextures(2,names,0)
        glActiveTexture(GL_TEXTURE0)
        glBindTexture(GL_TEXTURE_EXTERNAL_OES,names[0])
        glTexParameteri(GL_TEXTURE_EXTERNAL_OES,GL_TEXTURE_MIN_FILTER,GL_LINEAR)
        glTexParameteri(GL_TEXTURE_EXTERNAL_OES,GL_TEXTURE_MAG_FILTER,GL_LINEAR)
        image=SurfaceTexture(names[0])
        image.setDefaultBufferSize(w,h)
        image.setOnFrameAvailableListener({ update() },worker)
        input=Surface(image)
        glBindTexture(GL_TEXTURE_2D,names[1])
        glTexImage2D(GL_TEXTURE_2D,0,GL_RGBA8,w,h,0,GL_RGBA,GL_UNSIGNED_BYTE,null)
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR)
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MAG_FILTER,GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE)
        glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE)
        glGenFramebuffers(1,fb,0)
        glBindFramebuffer(GL_FRAMEBUFFER,fb[0])
        glFramebufferTexture2D(GL_FRAMEBUFFER,GL_COLOR_ATTACHMENT0,GL_TEXTURE_2D,names[1],0)
        check(glCheckFramebufferStatus(GL_FRAMEBUFFER)==GL_FRAMEBUFFER_COMPLETE)
        glBindFramebuffer(GL_FRAMEBUFFER,0)
    }
    fun fits(width:Int,height:Int)=width==w && height==h
    fun record(root:View,done:(Boolean)->Unit) {
        next=done
        ui.post {
            if (closed || !root.isAttachedToWindow || root.width<=0 || root.height<=0) {
                done(false)
                return@post
            }
            try {
                val c=input.lockHardwareCanvas()
                try {
                    c.drawColor(android.graphics.Color.WHITE)
                    c.scale(w.toFloat()/root.width,h.toFloat()/root.height)
                    root.draw(c)
                } finally { input.unlockCanvasAndPost(c) }
            } catch(e:Exception) {
                Log.w("LGVapor","reflection capture",e)
                done(false)
            }
        }
    }
    private fun update() {
        if (closed) return
        val done=next ?: return
        next=null
        val ok=try {
            check(current())
            glActiveTexture(GL_TEXTURE0)
            glBindTexture(GL_TEXTURE_EXTERNAL_OES,names[0])
            image.updateTexImage()
            image.getTransformMatrix(matrix)
            glBindFramebuffer(GL_FRAMEBUFFER,fb[0])
            glViewport(0,0,w,h)
            glUseProgram(program)
            glUniformMatrix4fv(glGetUniformLocation(program,"transform"),1,false,matrix,0)
            glDrawArrays(GL_TRIANGLES,0,3)
            glBindFramebuffer(GL_FRAMEBUFFER,0)
            glBindTexture(GL_TEXTURE_2D,names[1])
            glGenerateMipmap(GL_TEXTURE_2D)
            glGetError()==GL_NO_ERROR
        } catch(e:Exception) { Log.w("LGVapor","reflection texture",e); false }
        ui.post { done(ok) }
    }
    fun close() {
        closed=true
        next=null
        image.setOnFrameAvailableListener(null)
        image.release()
        input.release()
        glDeleteFramebuffers(1,fb,0)
        glDeleteTextures(2,names,0)
    }
}
