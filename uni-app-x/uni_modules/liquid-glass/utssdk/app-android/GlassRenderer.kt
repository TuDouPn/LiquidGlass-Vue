package uts.sdk.modules.liquidGlass

import android.graphics.SurfaceTexture
import android.opengl.EGL14.*
import android.opengl.EGLExt.EGL_OPENGL_ES3_BIT_KHR
import android.opengl.EGLConfig
import android.opengl.GLES11Ext.GL_TEXTURE_EXTERNAL_OES
import android.opengl.GLES30.*
import android.os.Handler
import android.os.HandlerThread
import android.view.Surface

// All EGL and SurfaceTexture operations run on the same thread. The UI draws
// only the background subtree into the input Surface, never the window.
internal class GlassRenderer(
    private val output: SurfaceTexture,
    private var width: Int,
    private var height: Int,
    private val kind: String,
    private val density: Float,
    private val ready: (Surface?) -> Unit,
    private val presented: () -> Unit,
    private val failed: (String) -> Unit
) {
    private var ownsContext = false
    private var window = EGL_NO_SURFACE
    private var program = 0
    private var camera: SurfaceTexture? = null
    private var input: Surface? = null
    private val matrix = FloatArray(16)
    private var matrixId = 0
    private var copy = 0
    private var framebuffer = 0
    private val textures = IntArray(3)
    private lateinit var uniforms: GlassUniforms
    @Volatile private var closed = false
    @Volatile var optics = GlassParams()

    private var wave: WavePass? = null
    fun start(scene:Transition? = null) {
        worker.post {
            if (closed) return@post
            try {
                initEgl()
                if (scene==null) windows.add(this)
                if (scene!=null) {
                    val pass=WavePass(width,height,scene)
                    wave=pass
                    pass.setup(this)
                    ready(null)
                    return@post
                }
                glActiveTexture(GL_TEXTURE0)
                val control = kind == "slider" || kind == "switch" || kind == "checkbox"
                program = link(if (control) GlassShaders.CONTROL else GlassShaders.GLASS)
                glUseProgram(program)
                uniforms = GlassUniforms(program, width, height, density, kind)
                glGenTextures(3, textures, 0)
                if (control) {
                    ready(null)
                    return@post
                }
                copy = link(COPY)
                matrixId = glGetUniformLocation(copy, "transform")
                glBindTexture(GL_TEXTURE_EXTERNAL_OES, textures[0])
                glTexParameteri(GL_TEXTURE_EXTERNAL_OES, GL_TEXTURE_MIN_FILTER, GL_LINEAR)
                glTexParameteri(GL_TEXTURE_EXTERNAL_OES, GL_TEXTURE_MAG_FILTER, GL_LINEAR)
                // A cropped GPU pass converts Android's external image to the mipmapped
                // sampler2D used by our original WebGL2 shaders, without a CPU readback.
                bind2D(1, width, height)
                val names = IntArray(1)
                glGenFramebuffers(1, names, 0)
                framebuffer = names[0]
                glBindFramebuffer(GL_FRAMEBUFFER, framebuffer)
                glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, textures[1], 0)
                check(glCheckFramebufferStatus(GL_FRAMEBUFFER) == GL_FRAMEBUFFER_COMPLETE) { "background FBO" }
                bind2D(2, 1, 1)
                glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, java.nio.ByteBuffer.allocateDirect(4))
                glActiveTexture(GL_TEXTURE0)
                val texture = SurfaceTexture(textures[0])
                camera = texture
                texture.setDefaultBufferSize(width, height)
                texture.setOnFrameAvailableListener({ render(it) }, worker)
                val surface = Surface(texture)
                input = surface
                ready(surface)
            } catch (e: Exception) {
                failed(e.message ?: "EGL initialization")
            }
        }
    }

    // A height transition (accordion, search) can allocate dozens of EGL
    // windows if we recreate a renderer at each intermediate layout.
    fun resize(w:Int,h:Int) {
        worker.post {
            if (closed) return@post
            try {
                makeCurrent()
                width=w
                height=h
                camera?.setDefaultBufferSize(w,h)
                if (camera!=null) bind2D(1,w,h)
                track=null
                glUseProgram(program)
                uniforms=GlassUniforms(program,w,h,density,kind)
                ready(input)
            } catch(e:Exception) { failed(e.message ?: "resize") }
        }
    }

    private fun bind2D(index: Int, w: Int, h: Int) {
        glActiveTexture(GL_TEXTURE0 + index)
        glBindTexture(GL_TEXTURE_2D, textures[index])
        glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, null)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, if (w > 1) GL_LINEAR_MIPMAP_LINEAR else GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE)
        glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE)
    }

    fun link(fragment: String, vertex: String = VERTEX): Int {
        programs[fragment]?.let { return it }
        val id = glCreateProgram()
        attach(id, GL_VERTEX_SHADER, vertex)
        if (vertex!=VERTEX) glBindAttribLocation(id,0,"aDot")
        attach(id, GL_FRAGMENT_SHADER, fragment)
        glLinkProgram(id)
        val status = IntArray(1)
        glGetProgramiv(id, GL_LINK_STATUS, status, 0)
        check(status[0] == GL_TRUE) { glGetProgramInfoLog(id) }
        programs[fragment] = id
        return id
    }

    private fun createContext() {
        display = eglGetDisplay(EGL_DEFAULT_DISPLAY)
        check(display != EGL_NO_DISPLAY && eglInitialize(display, null, 0, null, 0)) { "EGL display" }
        val attrs = intArrayOf(
            EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT_KHR, EGL_SURFACE_TYPE, EGL_WINDOW_BIT,
            EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8, EGL_NONE
        )
        val configs = arrayOfNulls<EGLConfig>(1)
        val count = IntArray(1)
        check(eglChooseConfig(display, attrs, 0, configs, 0, 1, count, 0) && count[0] > 0) { "GLES 3 config" }
        context = eglCreateContext(display, configs[0], EGL_NO_CONTEXT, intArrayOf(EGL_CONTEXT_CLIENT_VERSION, 3, EGL_NONE), 0)
        check(context != EGL_NO_CONTEXT) { "GLES 3 context" }
        config = configs[0]
    }

    private fun initEgl() {
        users++
        ownsContext = true
        if (context == EGL_NO_CONTEXT) createContext()
        window = eglCreateWindowSurface(display, config, output, intArrayOf(EGL_NONE), 0)
        check(window != EGL_NO_SURFACE && eglMakeCurrent(display, window, window, context)) { "EGL window" }
    }

    private fun makeCurrent() {
        check(eglMakeCurrent(display, window, window, context)) { "EGL current" }
        glViewport(0, 0, width, height)
        glBindFramebuffer(GL_FRAMEBUFFER, 0)
        for (i in 1..2) {
            glActiveTexture(GL_TEXTURE0+i)
            glBindTexture(GL_TEXTURE_2D, textures[i])
        }
        glActiveTexture(GL_TEXTURE0)
        glBindTexture(GL_TEXTURE_EXTERNAL_OES, textures[0])
    }

    private fun attach(program: Int, type: Int, source: String) {
        val shader = glCreateShader(type)
        glShaderSource(shader, source)
        glCompileShader(shader)
        val status = IntArray(1)
        glGetShaderiv(shader, GL_COMPILE_STATUS, status, 0)
        check(status[0] == GL_TRUE) { glGetShaderInfoLog(shader) }
        glAttachShader(program, shader)
        glDeleteShader(shader)
    }

    // Same two endpoint textures as controls/glass/runtime.ts. Animate fill
    // and the lens via uniforms; never snapshot a rail during a drag.
    private var track: Track? = null
    fun drawControl(p: GlassParams) {
        worker.post {
            if (closed) return@post
            try {
                val next = p.track ?: return@post
                makeCurrent()
                if (next != track) {
                    val image = android.graphics.Bitmap.createBitmap(width, height, android.graphics.Bitmap.Config.ARGB_8888)
                    try {
                        val canvas = android.graphics.Canvas(image)
                        val paint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG)
                        for (index in 1..2) {
                            image.eraseColor(0)
                            next.draw(canvas, paint, if (index == 1) 0f else 1f)
                            bind2D(index, width, height)
                            android.opengl.GLUtils.texSubImage2D(GL_TEXTURE_2D, 0, 0, 0, image)
                            glGenerateMipmap(GL_TEXTURE_2D)
                        }
                        track = next
                    } finally {
                        image.recycle()
                    }
                }
                draw(p)
            } catch (e: Exception) {
                failed(e.message ?: "track")
            }
        }
    }

    private fun render(texture: SurfaceTexture) {
        if (closed) return
        try {
            makeCurrent()
            texture.updateTexImage()
            texture.getTransformMatrix(matrix)
            glUseProgram(copy)
            glBindFramebuffer(GL_FRAMEBUFFER, framebuffer)
            glUniformMatrix4fv(matrixId, 1, false, matrix, 0)
            glDrawArrays(GL_TRIANGLES, 0, 3)
            glBindFramebuffer(GL_FRAMEBUFFER, 0)
            glActiveTexture(GL_TEXTURE1)
            glGenerateMipmap(GL_TEXTURE_2D)
            glActiveTexture(GL_TEXTURE0)
            draw(optics)
        } catch (e: Exception) {
            failed(e.message ?: "EGL frame")
        }
    }

    fun renderWave(t:Float) {
        worker.post {
            if (closed) return@post
            try {
                makeCurrent()
                wave?.draw(t)
                present()
            } catch(e:Exception) { failed(e.message ?: "wave") }
        }
    }

    private var uploaded:android.graphics.Bitmap?=null
    fun redraw(p:GlassParams) {
        worker.post {
            if (closed) return@post
            try { makeCurrent(); draw(p) } catch(e:Exception) { failed(e.message ?: "redraw") }
        }
    }
    private fun draw(frame: GlassParams) {
        val tile=frame.tile
        if (tile!=null && tile!==uploaded) {
            glActiveTexture(GL_TEXTURE2)
            android.opengl.GLUtils.texImage2D(GL_TEXTURE_2D,0,tile,0)
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_REPEAT)
            glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR)
            glGenerateMipmap(GL_TEXTURE_2D)
            glActiveTexture(GL_TEXTURE0)
            uploaded=tile
        }
        val reflection = frame.reflection
        if (reflection!=null) {
            glActiveTexture(GL_TEXTURE3)
            if (reflection.image==null) glBindTexture(GL_TEXTURE_2D,mirror?.texture ?: 0)
            else {
                if (sharedAround[0]==0) glGenTextures(1,sharedAround,0)
                glBindTexture(GL_TEXTURE_2D,sharedAround[0])
                if (lastAround?.get()!==reflection.image) {
                    android.opengl.GLUtils.texImage2D(GL_TEXTURE_2D,0,reflection.image,0)
                    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_MIN_FILTER,GL_LINEAR_MIPMAP_LINEAR)
                    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE)
                    glTexParameteri(GL_TEXTURE_2D,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE)
                    glGenerateMipmap(GL_TEXTURE_2D)
                    lastAround=java.lang.ref.WeakReference(reflection.image)
                }
            }
            glActiveTexture(GL_TEXTURE0)
        }
        glUseProgram(program)
        uniforms.applyFrame(frame)
        glDrawArrays(GL_TRIANGLES, 0, 3)
        present()
    }

    private fun present() {
        val error = glGetError()
        check(error == GL_NO_ERROR) { "GL " + error }
        check(eglSwapBuffers(display, window)) { "EGL swap " + eglGetError() }
        presented()
    }

    fun close() {
        if (closed) return
        closed = true
        worker.post {
            windows.remove(this)
            camera?.setOnFrameAvailableListener(null)
            input?.release()
            camera?.release()
            if (!ownsContext) return@post
            if (window != EGL_NO_SURFACE) {
                if (eglMakeCurrent(display, window, window, context)) {
                    if (users==1) { mirror?.close(); mirror=null }
                    wave?.dispose()
                    wave=null
                    if (framebuffer != 0) glDeleteFramebuffers(1, intArrayOf(framebuffer), 0)
                    glDeleteTextures(3, textures, 0)
                }
                eglMakeCurrent(display, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT)
                eglDestroySurface(display, window)
            }
            if (--users == 0) {
                programs.clear()
                sharedAround[0]=0
                lastAround=null
                if (context != EGL_NO_CONTEXT) eglDestroyContext(display, context)
                if (display != EGL_NO_DISPLAY) eglTerminate(display)
                eglReleaseThread()
                context = EGL_NO_CONTEXT
                display = EGL_NO_DISPLAY
                config = null
            }
        }
    }

    companion object {
        // The original mobile engine compiles each shader once. Serialize the
        // Android windows on one GL thread and retain their independent textures.
        private val worker = Handler(HandlerThread("LiquidGlass").apply { start() }.looper)
        private var users = 0
        private val windows = mutableSetOf<GlassRenderer>()
        private var mirror:MirrorPlane?=null
        private fun activate():GlassRenderer? {
            val view=windows.firstOrNull { !it.closed } ?: return null
            view.makeCurrent()
            return view
        }
        fun captureMirror(root:android.view.View,w:Int,h:Int,done:(Boolean)->Unit) {
            worker.post {
                try {
                    val renderer=activate() ?: error("No active glass")
                    if (mirror?.fits(w,h)!=true) {
                        mirror?.close()
                        mirror=MirrorPlane(w,h,renderer.link(COPY),worker) { activate()!=null }
                    }
                    mirror!!.record(root,done)
                } catch (_:Exception) { root.post { done(false) } }
            }
        }
        private val sharedAround = IntArray(1)
        private var lastAround: java.lang.ref.WeakReference<android.graphics.Bitmap>? = null
        private val programs = mutableMapOf<String, Int>()
        private var display = EGL_NO_DISPLAY
        private var context = EGL_NO_CONTEXT
        private var config: EGLConfig? = null
        private const val VERTEX = """#version 300 es
out vec2 vUv;
void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    vUv = p;
    gl_Position = vec4(2.0 * p - 1.0, 0.0, 1.0);
}"""

        private const val COPY = """#version 300 es
#extension GL_OES_EGL_image_external_essl3 : require
precision highp float;
uniform samplerExternalOES background;
uniform mat4 transform;
in vec2 vUv;
out vec4 color;
void main() {
    color = texture(background, (transform * vec4(vUv, 0.0, 1.0)).xy);
}"""
    }
}
