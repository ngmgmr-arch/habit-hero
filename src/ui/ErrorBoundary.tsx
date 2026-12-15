import { Component, type ComponentChildren } from 'preact'
import { KEY } from '../core/storage'

/** Last line of defence: never a blank screen; offers to save the raw data and reset. */
export class ErrorBoundary extends Component<{ children: ComponentChildren }, { err?: string }> {
  state: { err?: string } = {}
  componentDidCatch(e: Error) { this.setState({ err: e.message }) }
  render() {
    if (!this.state.err) return this.props.children
    const download = () => {
      const blob = new Blob([localStorage.getItem(KEY) || ''], { type: 'application/json' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'habit-hero-raw.json'; a.click()
    }
    const reset = () => {
      if (!confirm('متأكد؟ نحفظ نسخة من البيانات القديمة داخل الجهاز ثم نبدأ من جديد.')) return
      const raw = localStorage.getItem(KEY); if (raw) localStorage.setItem(`habit-hero:corrupt:${Date.now()}`, raw)
      localStorage.removeItem(KEY); location.reload()
    }
    return (
      <div class="screen" style={{ paddingTop: '20vh' }}>
        <div class="card">
          <h3>صار خلل غير متوقع 🙏</h3>
          <p class="muted small">{this.state.err}</p>
          <button class="ghost" onClick={download}>تنزيل بياناتي</button>
          <button class="big" onClick={() => location.reload()}>إعادة المحاولة</button>
          <button class="link danger" onClick={reset}>البدء من جديد</button>
        </div>
      </div>
    )
  }
}
