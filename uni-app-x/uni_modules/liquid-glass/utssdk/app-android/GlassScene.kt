package uts.sdk.modules.liquidGlass

import android.animation.ValueAnimator
import android.app.Activity
import android.graphics.Bitmap
import android.graphics.RectF
import android.graphics.SurfaceTexture
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.PixelCopy
import android.view.TextureView
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.PopupWindow
import kotlin.math.*

internal data class Reflection(val image:Bitmap?, val x:Int, val y:Int, val w:Int, val h:Int)

object GlassScene {
    private val ui = Handler(Looper.getMainLooper())
    private var active: Sweep? = null
    private var serial = 0
    private var pending:Runnable? = null
    private var retained:java.lang.ref.WeakReference<Bitmap>?=null
    private var opening:Bitmap?=null
    internal val snapshot:Bitmap? get() = opening ?: retained?.get()
    private var around:Bitmap? = null
    private var gpu=false
    private var revision=0
    private val planes = java.util.WeakHashMap<GlassTexture,Boolean>()
    internal fun add(v:GlassTexture) { planes[v] = true }
    internal fun remove(v:GlassTexture) { planes.remove(v) }

    // PixelCopy reads only the current application's window, including TextureViews.
    // Never keep a window in the GL worker or write the pixels to storage.
    private fun copy(a:Activity, scale:Float, finish:(Bitmap?)->Unit) {
        val root = a.window.decorView
        if (Build.VERSION.SDK_INT<26 || a.isFinishing || a.isDestroyed ||
            !root.isAttachedToWindow || root.width==0 || root.height==0) { finish(null); return }
        val dst = try {
            Bitmap.createBitmap(max(1,(root.width*scale).roundToInt()),max(1,(root.height*scale).roundToInt()),Bitmap.Config.ARGB_8888)
        } catch (_:OutOfMemoryError) { finish(null); return }
        var sent = false
        val timeout = Runnable { if (!sent) { sent=true; finish(null) } }
        ui.postDelayed(timeout,450)
        try {
            PixelCopy.request(a.window,dst,{ status ->
                ui.removeCallbacks(timeout)
                if (!sent) {
                    sent=true
                    finish(if (status==PixelCopy.SUCCESS && !a.isDestroyed) dst else null)
                }
            },ui)
        } catch (_:Exception) { ui.removeCallbacks(timeout); timeout.run() }
    }
    fun freeze(a:Activity, done:()->Unit) {
        val id = ++serial
        copy(a,1f) { bmp ->
            if (serial==id) {
                opening=bmp
                retained=if (bmp==null) null else java.lang.ref.WeakReference(bmp)
                done()
                // Each open panel owns its image after it binds.
                ui.postDelayed({ if (serial==id) opening=null },1200)
            }
        }
    }
    fun reflect(a:Activity) {
        pending?.let { ui.removeCallbacks(it) }
        val task = Runnable {
            pending=null
            if (active!=null || !a.hasWindowFocus()) return@Runnable
            val version = serial
            val root=a.window.decorView
            val scale=0.5f/a.resources.displayMetrics.density
            val ticket=++revision
            fun publish(gpuImage:Boolean,bitmap:Bitmap?) {
                if (ticket!=revision || version!=serial || active!=null || a.isDestroyed) return
                gpu=gpuImage
                around=bitmap
                val visible=planes.keys.filter { it.isShown }
                // Reuse the backdrop. Rebinding the updated reflection does
                // not require another recording of every card on the page.
                val queue=visible.iterator()
                val distribute=object:Runnable {
                    override fun run() {
                        if (ticket!=revision || version!=serial || active!=null || !root.isAttachedToWindow) return
                        // One new rim per display tick avoids an EGL swap burst.
                        // Busy lenses already pick up the latest scene when drawn.
                        while (queue.hasNext()) {
                            if (queue.next().reflect()) break
                        }
                        if (queue.hasNext()) root.postOnAnimation(this)
                    }
                }
                root.postOnAnimation(distribute)
            }
            GlassRenderer.captureMirror(root,(root.width*scale).roundToInt(),(root.height*scale).roundToInt()) { ok ->
                if (ok) publish(true,null)
                else if (ticket==revision && !a.isDestroyed) copy(a,scale) { bitmap -> publish(false,bitmap) }
            }
        }
        pending=task
        ui.postDelayed(task,240)
    }
    internal fun sample(v:View, pos:IntArray):Reflection? {
        val image=around
        if (!gpu && image==null) return null
        val root=v.rootView
        if (root.width==0 || root.height==0) return null
        return Reflection(image,pos[0],pos[1],root.width,root.height)
    }

    fun sweep(a:Activity, control:View?, change:()->Unit) {
        interrupt()
        if (control==null || !control.isShown || Build.VERSION.SDK_INT<26 ||
            !ValueAnimator.areAnimatorsEnabled()) { change(); return }
        val root=a.window.decorView
        val dp=a.resources.displayMetrics.density
        val width=root.width/dp
        val height=root.height/dp
        val scale=min(min(2f,dp),sqrt(1500000f/(width*height)))/dp
        val loc=IntArray(2)
        control.getLocationInWindow(loc)
        val rect=RectF(loc[0]/dp,loc[1]/dp,(loc[0]+control.width)/dp,(loc[1]+control.height)/dp)
        val run=Sweep(a,change)
        active=run
        copy(a,scale) { old ->
            if (active!==run) return@copy
            if (old==null || !run.hold(old)) { run.end("no old image"); return@copy }
            run.commit()
            // The cover lives in a separate window, so the new page can draw
            // behind it without either flashing or copying the cover itself.
            root.postOnAnimation { root.postOnAnimation { root.postOnAnimation {
                if (active===run) copy(a,scale) { next ->
                    if (active===run) {
                        if (next==null) run.end("no new image")
                        else run.play(Transition(old,next,rect,width,height))
                    }
                }
            } } }
        }
    }
    fun interrupt() { active?.end("interrupted") }
    fun clear() {
        interrupt()
        ++serial
        opening=null
        retained=null
        gpu=false
        ++revision
        around=null
        pending?.let { ui.removeCallbacks(it) }
        pending=null
    }

    private class Sweep(val app:Activity, val change:()->Unit) : TextureView.SurfaceTextureListener {
        private val host=FrameLayout(app)
        private val still=ImageView(app)
        private val popup=PopupWindow(host,-1,-1,false)
        private var renderer:GlassRenderer?=null
        private var committed=false
        private var start=0L
        private var frames=0
        private lateinit var scene:Transition
        private val timeout=Runnable { end("timeout") }
        fun commit() {
            if (committed) return
            committed=true
            change()
        }
        fun hold(bitmap:Bitmap):Boolean = try {
            still.setImageBitmap(bitmap)
            still.scaleType=ImageView.ScaleType.FIT_XY
            host.addView(still,FrameLayout.LayoutParams(-1,-1))
            popup.isTouchable=false
            popup.isClippingEnabled=false
            popup.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(0))
            popup.animationStyle=0
            popup.showAtLocation(app.window.decorView,Gravity.TOP or Gravity.START,0,0)
            ui.postDelayed(timeout,6500)
            true
        } catch (_:Exception) { false }

        fun play(data:Transition) {
            scene=data
            val surface=TextureView(app)
            surface.isOpaque=false
            surface.surfaceTextureListener=this
            host.addView(surface,FrameLayout.LayoutParams(-1,-1))
        }
        private val tick=object:Runnable {
            override fun run() {
                if (active!==this@Sweep) return
                val now=System.nanoTime()
                if (start==0L) start=now
                val elapsed=(now-start)*1e-9f
                if (elapsed>=WaveStyle.total || app.isDestroyed || !app.hasWindowFocus()) end("finish")
                else renderer?.renderWave(elapsed)
            }
        }
        override fun onSurfaceTextureAvailable(surface:SurfaceTexture,w:Int,h:Int) {
            if (active!==this) return
            val width=scene.before.width
            val height=scene.before.height
            surface.setDefaultBufferSize(width,height)
            val gl=GlassRenderer(surface,width,height,"wave",1f,
                ready={ui.post(tick)},
                presented={ui.post {
                    if (active===this) {
                        frames++
                        host.postOnAnimation(tick)
                    }
                }},
                failed={reason->ui.post { end(reason) }})
            renderer=gl
            gl.start(scene)
        }
        override fun onSurfaceTextureUpdated(surface:SurfaceTexture) { still.visibility=View.INVISIBLE }
        override fun onSurfaceTextureSizeChanged(surface:SurfaceTexture,w:Int,h:Int) {}
        override fun onSurfaceTextureDestroyed(surface:SurfaceTexture):Boolean { end("detached"); return true }
        fun end(reason:String) {
            if (active!==this) return
            active=null
            ui.removeCallbacks(timeout)
            host.removeCallbacks(tick)
            renderer?.close()
            renderer=null
            runCatching { popup.dismiss() }
            Log.i("LGRoam","Sweep=$reason frames=$frames")
            commit()
        }
    }
}
