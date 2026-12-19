package uts.sdk.modules.liquidGlass

import android.content.Context
import kotlin.math.abs
import kotlin.math.min
import android.graphics.Color
import android.graphics.PorterDuff
import android.graphics.SurfaceTexture
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.util.Log
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.view.ViewTreeObserver
import android.widget.FrameLayout

class GlassTexture(ctx: Context, private val kind: String, private val report: (String) -> Unit) :
    FrameLayout(ctx), TextureView.SurfaceTextureListener, ViewTreeObserver.OnScrollChangedListener {
    private val control = kind == "slider" || kind == "switch" || kind == "checkbox"
    private var ready = false
    var live = false
    private var checkCrop = false
    private val beforeDraw = ViewTreeObserver.OnPreDrawListener {
        if (checkCrop) {
            checkCrop = false
            onScrollChanged()
        }
        if (live && source?.isDirty == true) refresh()
        true
    }
    private val texture = TextureView(ctx)
    private val origin = IntArray(2)
    private val location = IntArray(2)
    private var sampledX = Int.MIN_VALUE
    private var sampledY = Int.MIN_VALUE
    private var source: View? = null
    private var renderer: GlassRenderer? = null
    private var input: Surface? = null
    private var mode = 2
    private var radius = 0f
    private var params = GlassParams()
    private var pending = false
    private var queued = false
    private var busy = false
    private var disposed = false
    private var lastState = ""
    private var total = 0
    private var nanos = 0L
    private var generation = 0
    private val frame = Runnable { queued = false; capture() }
    private val stats = Runnable {
        if (total > 0) Log.i("LGVapor", "mode=$mode frames=$total region=${width}x$height recordUs=${nanos / total / 1000}")
        total = 0
        nanos = 0
    }
    private val layoutChanged = OnLayoutChangeListener { _, l, t, r, b, ol, ot, oldRight, ob ->
        if (r-l != oldRight-ol || b-t != ob-ot) refresh() else onScrollChanged()
    }

    init {
        texture.isOpaque = false
        texture.alpha = 0f
        texture.surfaceTextureListener = this
        addView(texture, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
    }

    // GlassTravelLens.vue uses the same slide spring as the upstream engine.
    // Run it on the UI frame clock without crossing the UTS bridge per pixel.
    var highlight:View?=null
    private var following=false
    private val pressure=Spring()
    private val slide = Spring()
    private var goal = 0f
    private var previous = 0L
    private val animateSlide = object : Runnable {
        override fun run() {
            if (!isAttachedToWindow || disposed) return
            val now = System.nanoTime()
            val dt = if (previous == 0L) 1f/120 else ((now-previous)*1e-9f).coerceIn(0f, 0.05f)
            var moving = slide.step(goal, if (following) 40f else GlassDefaults.slideOmega,
                if (following) 0.999f else GlassDefaults.slideZeta,dt)
            if (highlight!=null) {
                val down=following || abs(slide.x-goal)>1.25f
                moving=pressure.step(if (down) 1f else 0f,16f,0.6f,dt) || moving
                val pc=pressure.x.coerceIn(0f,1f)
                scaleX=1+pressure.x*0.12f
                scaleY=1+pressure.x*0.35f
                alpha=min(1f,pc*6)
                highlight?.alpha=1-alpha
                params=params.copy(tint=1-pc,press=pc,confirm=true)
            }
            translationX = slide.x * resources.displayMetrics.density
            refresh()
            previous = if (moving) now else 0L
            if (moving) postOnAnimation(this)
        }
    }

    fun follow(x:Float, animate:Boolean, tracking:Boolean) {
        following=tracking
        travel(x,animate)
    }

    fun travel(x: Float, animate: Boolean) {
        removeCallbacks(animateSlide)
        goal = x
        if (!animate || !isAttachedToWindow ||
            (Build.VERSION.SDK_INT >= 26 && !android.animation.ValueAnimator.areAnimatorsEnabled())) {
            if (highlight!=null) {
                pressure.reset(0f)
                alpha=0f
                highlight?.alpha=1f
                scaleX=1f
                scaleY=1f
            }
            slide.reset(x)
            previous = 0L
            translationX = x * resources.displayMetrics.density
            refresh()
        } else if (x != slide.x || highlight!=null) postOnAnimation(animateSlide)
    }

    private var snapshot:android.graphics.Bitmap? = null
    private var panel=false
    fun setSource(view: View?, overlay:Boolean=false, behindPanel:Boolean=false) {
        panel=behindPanel
        snapshot=if (overlay) GlassScene.snapshot else null
        source?.removeOnLayoutChangeListener(layoutChanged)
        source = view
        view?.addOnLayoutChangeListener(layoutChanged)
        if (view != null && renderer == null && texture.isAvailable) open(texture.surfaceTexture!!)
        if (view == null) fallback("missing source") else refresh()
    }

    private var cached=false
    internal fun ink(image:android.graphics.Bitmap, phase:Float) {
        if (params.tile===image && params.phase==phase) return
        params=GlassParams(radius=height/resources.displayMetrics.density/2,tint=0f,blur=0f,tile=image,phase=phase)
        if (!ready || !cached || queued || busy || disposed) { refresh(); return }
        busy=true
        renderer?.redraw(params)
    }

    internal fun updateLens(p: GlassParams) {
        // Equality includes the press, track color and fill. A retained surface
        // does not need the same end state submitted again after a tab change.
        if (p == params && ready && !live && !pending && texture.alpha == 1f) return
        params = p
        // GlassControl computes the spring in an animation callback already.
        // Submit it in this vsync, coalescing newer values while the GPU is busy.
        if (control && ready && !queued && !busy && !disposed) {
            pending = true
            capture()
        } else refresh()
    }

    fun configure(mode: Int, radius: Float, tint: Float, blur: Float) {
        this.mode = mode
        this.radius = radius.coerceAtLeast(0f) * resources.displayMetrics.density
        params = GlassParams(mode, radius, tint.coerceIn(0f, 1f), blur.coerceAtLeast(0f))
        if (mode == 0) {
            texture.alpha = 0f
            background = null
            state("off")
        } else {
            if (texture.alpha == 0f) placeholder()
            if (renderer == null && texture.isAvailable) open(texture.surfaceTexture!!)
            refresh()
        }
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (!control) {
            GlassScene.add(this)
            viewTreeObserver.addOnScrollChangedListener(this)
            viewTreeObserver.addOnPreDrawListener(beforeDraw)
        }
        refresh()
    }

    override fun onDetachedFromWindow() {
        GlassScene.remove(this)
        if (viewTreeObserver.isAlive && !control) {
            viewTreeObserver.removeOnScrollChangedListener(this)
            viewTreeObserver.removeOnPreDrawListener(beforeDraw)
        }
        removeCallbacks(animateSlide)
        travel(goal, false)
        close()
        super.onDetachedFromWindow()
    }

    override fun onWindowVisibilityChanged(visibility: Int) {
        super.onWindowVisibilityChanged(visibility)
        if (visibility == VISIBLE) refresh()
    }

    override fun onVisibilityChanged(changedView: View, visibility: Int) {
        super.onVisibilityChanged(changedView, visibility)
        if (visibility == VISIBLE && isAttachedToWindow) {
            // v-show retains the TextureView. Its final coordinates become known
            // only after layout, so defer the crop comparison until pre-draw.
            checkCrop = !control
            if (pending || live || !ready) refresh()
        }
    }

    override fun onScrollChanged() {
        // In Roam the plane scrolls with its glass. Reuse the exact GPU image
        // until the relative crop changes. The fixed overlay test still resamples.
        val view = source ?: return
        if (disposed || mode == 0 || !isShown) return
        view.getLocationInWindow(origin)
        getLocationInWindow(location)
        if (origin[0]-location[0] != sampledX || origin[1]-location[1] != sampledY) refresh()
    }

    internal fun reflect():Boolean {
        if (snapshot!=null || control || !isShown || width<=0 || height<=0 || alpha==0f ||
            params.tint>=1f || params.tile!=null || !getLocalVisibleRect(android.graphics.Rect())) return false
        if (!ready || !cached || queued || busy || disposed || mode==0) return false
        getLocationInWindow(location)
        busy=true
        renderer?.redraw(params.copy(reflection=GlassScene.sample(this,location)))
        return true
    }

    fun refresh() {
        if (disposed || mode == 0) return
        pending = true
        if (!busy && !queued && isAttachedToWindow && windowVisibility == VISIBLE && ready) {
            queued = true
            postOnAnimation(frame)
        }
    }

    private fun capture() {
        if (!pending || busy || mode == 0 || !isShown || windowVisibility != VISIBLE) return
        if (control) {
            if (params.track == null || !ready) return
            busy = true
            pending = false
            renderer?.drawControl(params)
            return
        }
        if (highlight!=null && alpha==0f) return
        val view = source ?: return
        val surface = input ?: return
        if (!view.isAttachedToWindow || view.width == 0 || view.height == 0) return
        // Reject a parent containing the glass, which would feed the output into itself.
        var ancestor = parent
        while (ancestor != null) {
            if (ancestor === view) { fallback("recursive source"); return }
            ancestor = ancestor.parent
        }
        view.getLocationInWindow(origin)
        getLocationInWindow(location)
        val start = System.nanoTime()
        try {
            busy = true
            pending = false
            renderer?.optics = params.copy(reflection=GlassScene.sample(this,location))
            val canvas = surface.lockHardwareCanvas()
            try {
                canvas.drawColor(Color.WHITE, PorterDuff.Mode.SRC)
                val photo=snapshot
                if (photo!=null) {
                    canvas.drawBitmap(photo,-location[0].toFloat(),-location[1].toFloat(),null)
                } else {
                    canvas.translate((origin[0] - location[0]).toFloat(), (origin[1] - location[1]).toFloat())
                    view.draw(canvas)
                    // Composite the translucent plane behind the glass, as in Roam.vue.
                    if (panel) canvas.drawColor(0xa8ffffff.toInt())
                }
            } finally {
                surface.unlockCanvasAndPost(canvas)
            }
            sampledX = origin[0]-location[0]
            sampledY = origin[1]-location[1]
            nanos += System.nanoTime() - start
            total++
            removeCallbacks(stats)
            postDelayed(stats, 500)
        } catch (e: Exception) {
            fallback(e.message ?: "capture")
        }
    }

    private fun state(value: String) {
        if (!disposed && lastState != value) {
            lastState = value
            Log.i("LGVapor", "$kind $value")
            report(value)
        }
    }

    private fun placeholder() {
        background = if (control) null else GradientDrawable().apply {
            cornerRadius = if (kind == "button") height / 2f else radius
            setColor(Color.argb((params.tint * 255).toInt(), 255, 255, 255))
        }
    }

    private fun fallback(reason: String) {
        close()
        if (mode == 0) return
        texture.alpha = 0f
        placeholder()
        state("fallback: " + reason)
    }

    private fun open(output: SurfaceTexture) {
        close()
        if (disposed || mode == 0 || texture.width <= 0 || texture.height <= 0) return
        if (texture.alpha == 0f) placeholder()
        if (Build.VERSION.SDK_INT < 23) { fallback("Android < 6"); return }
        val id = generation
        val engine = GlassRenderer(output, texture.width, texture.height, kind, resources.displayMetrics.density,
            ready = { surface -> post {
                if (id == generation) {
                    ready = true
                    input = surface
                    refresh()
                }
            } },
            presented = { post {
                if (id == generation) {
                    cached=true
                    busy = false
                    if (mode != 0 && (control || source != null)) {
                        texture.alpha = 1f
                        background = null
                        state(if (mode == 2) "GLES 3.0" else "blur")
                    }
                    if (pending) {
                        if (control) capture() else refresh()
                    }
                }
            } },
            failed = { reason -> post { if (id == generation) fallback(reason) } })
        renderer = engine
        engine.start()
    }

    private fun close() {
        generation++
        removeCallbacks(frame)
        removeCallbacks(stats)
        cached=false
        queued = false
        busy = false
        ready = false
        input = null
        renderer?.close()
        renderer = null
    }

    fun dispose() {
        disposed = true
        removeCallbacks(animateSlide)
        source?.removeOnLayoutChangeListener(layoutChanged)
        source = null
        snapshot = null
        GlassScene.remove(this)
        close()
    }

    override fun onSurfaceTextureAvailable(surface: SurfaceTexture, w: Int, h: Int) = open(surface)
    override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, w: Int, h: Int) {
        val current=renderer
        if (current==null || w<=0 || h<=0) { open(surface); return }
        ready=false
        cached=false
        current.resize(w,h)
    }
    override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}
    override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
        close()
        return true
    }
}
