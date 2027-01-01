import '@fontsource-variable/inter'
import '@fontsource-variable/noto-naskh-arabic'
import './globals.css'
import './study.css'
export const metadata = {
  title: 'Kalimati · Learn Arabic',
  description: 'Study Arabic, build your vocabulary, and review at your own pace.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={
          {
            '--medina': `url("${process.env.NEXT_PUBLIC_BASE_PATH}/medina.webp")`,
          } as React.CSSProperties
        }
      >
        {children}
      </body>
    </html>
  )
}
