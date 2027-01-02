export function Credit() {
  return (
    <footer className="credit">
      Kalimati is an independent study tool based on the{' '}
      <a
        href="https://play.google.com/store/apps/details?id=com.zinteli.arabichub"
        target="_blank"
        rel="noopener noreferrer"
      >
        ArabicHub app
      </a>{' '}
      by Zintelli Ltd. Lessons follow the Madinah Arabic books.{' '}
      <a
        href={(process.env.NEXT_PUBLIC_BASE_PATH || '') + '/privacy.html'}
        target="_blank"
        rel="noopener noreferrer"
      >
        Privacy
      </a>
    </footer>
  )
}
