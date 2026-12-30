/** Full-screen loader: logo, a line of text and a horizontal loading bar. index.html draws the same picture before the app starts.
    The bar creeps towards the end while the wait is unknown; `done` fills it. */
export function Loader({ title, label = "Loading your finances", done = false }: { title?: string; label?: string; done?: boolean }) {
  return <main className="loader" role="status" aria-live="polite" aria-busy={!done}>
    <div className="loader-aura" aria-hidden="true"><i/><i/></div>
    <img className="loader-logo" src={`${import.meta.env.BASE_URL}app-icon.svg`} alt="" width={76} height={76}/>
    <p className="loader-title">{title ?? <>EvenFold <span>Finance</span></>}</p>
    <span className="loader-bar" data-done={done || undefined} aria-hidden="true"><i><b/></i></span>
    <p className="loader-label">{label}</p>
  </main>;
}
