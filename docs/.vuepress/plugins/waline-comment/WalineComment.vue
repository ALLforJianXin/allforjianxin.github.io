<template>
  <div class="waline-plugin-placeholder" style="display: none;"></div>
</template>

<script>
const WRAPPER_ID = 'waline-vuepress-wrapper'
const MOUNT_ID = 'waline-vuepress-comment'
const STYLE_ID = 'waline-client-style'
const SCRIPT_ID = 'waline-client-script'

let walineAssetPromise = null

function ensureWalineAssets (withBase) {
  if (typeof window === 'undefined') {
    return Promise.resolve(null)
  }
  if (window.Waline && typeof window.Waline.init === 'function') {
    return Promise.resolve(window.Waline)
  }
  if (walineAssetPromise) {
    return walineAssetPromise
  }

  walineAssetPromise = new Promise((resolve, reject) => {
    if (!document.getElementById(STYLE_ID)) {
      const link = document.createElement('link')
      link.id = STYLE_ID
      link.rel = 'stylesheet'
      link.href = withBase('/waline/waline.css')
      document.head.appendChild(link)
    }

    const existingScript = document.getElementById(SCRIPT_ID)
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.Waline))
      existingScript.addEventListener('error', reject)
      return
    }

    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = withBase('/waline/waline.umd.js')
    script.async = true
    script.onload = () => resolve(window.Waline)
    script.onerror = (err) => {
      walineAssetPromise = null
      reject(err)
    }
    document.body.appendChild(script)
  })

  return walineAssetPromise
}

export default {
  name: 'WalineComment',
  data () {
    return {
      walineInstance: null,
      renderTimer: null,
      renderSeq: 0,
    }
  },
  mounted () {
    this.scheduleRender(this.$route && this.$route.path)

    this.$router.afterEach((to, from) => {
      if (to && from && to.path === from.path) {
        return
      }
      this.scheduleRender(to && to.path)
    })
  },
  beforeDestroy () {
    this.destroyInstance()
  },
  methods: {
    destroyInstance () {
      if (this.renderTimer) {
        clearTimeout(this.renderTimer)
        this.renderTimer = null
      }
      if (this.walineInstance && typeof this.walineInstance.destroy === 'function') {
        try {
          this.walineInstance.destroy()
        } catch (e) {
          // ignore destroy errors during route teardown
        }
      }
      this.walineInstance = null

      if (typeof document !== 'undefined') {
        const oldWrapper = document.getElementById(WRAPPER_ID)
        if (oldWrapper && oldWrapper.parentNode) {
          oldWrapper.parentNode.removeChild(oldWrapper)
        }
      }
    },
    resolvePageFrontmatter (routePath) {
      const pages = (this.$site && this.$site.pages) || []
      const matched = pages.find((p) => p.path === routePath)
      if (matched && matched.frontmatter) {
        return matched.frontmatter
      }
      return this.$frontmatter || {}
    },
    needComment (frontmatter) {
      if (!frontmatter) return true
      if (frontmatter.home === true) return false
      if (frontmatter.comment === false || frontmatter.comments === false) return false
      return true
    },
    scheduleRender (routePath) {
      this.renderSeq += 1
      const currentSeq = this.renderSeq
      this.destroyInstance()

      this.$nextTick(() => {
        const targetPath = routePath || (this.$route && this.$route.path) || window.location.pathname
        const frontmatter = this.resolvePageFrontmatter(targetPath)
        if (!this.needComment(frontmatter)) {
          return
        }
        this.tryMount(targetPath, frontmatter, currentSeq, 0)
      })
    },
    tryMount (routePath, frontmatter, seq, retries) {
      if (seq !== this.renderSeq) return

      const parentDOM = document.querySelector(WALINE_CONTAINER)
      if (!parentDOM) {
        if (retries < 15) {
          this.renderTimer = setTimeout(() => {
            this.tryMount(routePath, frontmatter, seq, retries + 1)
          }, 200)
        }
        return
      }

      const commentPath = frontmatter.pageId || frontmatter.permalink || routePath

      ensureWalineAssets(this.$withBase.bind(this))
        .then((Waline) => {
          if (seq !== this.renderSeq || !Waline || typeof Waline.init !== 'function') {
            return
          }

          const existing = document.getElementById(WRAPPER_ID)
          if (existing && existing.parentNode) {
            existing.parentNode.removeChild(existing)
          }

          const wrapper = document.createElement('div')
          wrapper.id = WRAPPER_ID
          wrapper.className = 'waline-vdoing-wrapper'

          const mountEl = document.createElement('div')
          mountEl.id = MOUNT_ID
          wrapper.appendChild(mountEl)
          parentDOM.appendChild(wrapper)

          this.walineInstance = Waline.init({
            el: `#${MOUNT_ID}`,
            lang: 'zh-CN',
            dark: 'body.theme-mode-dark',
            ...WALINE_OPTIONS,
            path: commentPath,
          })
        })
        .catch((err) => {
          // eslint-disable-next-line no-console
          console.error('[WalineComment] Failed to initialize:', err)
        })
    },
  },
}
</script>

<style lang="stylus">
.waline-vdoing-wrapper
  max-width 860px
  margin 1.5rem auto 0
  padding 1.5rem 2.5rem 2rem
  background var(--mainBg, #fff)
  box-shadow 0 1px 2px 0 rgba(0, 0, 0, 0.1)
  border-radius 2px
  box-sizing border-box
  @media (max-width: 959px)
    padding 1.2rem 1.8rem
  @media (max-width: 419px)
    padding 1rem 1.2rem

  .wl-panel
    background transparent
</style>
