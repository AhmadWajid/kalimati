const appScope = 'https://www.googleapis.com/auth/drive.appdata'
const api = 'https://www.googleapis.com/drive/v3/files'
const upload = 'https://www.googleapis.com/upload/drive/v3/files'
export const courseName = 'arabichub-course-v2.json'
export const prefix = 'arabichub-study-v1-'
export const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim()
type Token = { access_token?: string; expires_in: number; error?: string }
type Identity = {
  initTokenClient(options: {
    client_id: string
    scope: string
    prompt: string
    include_granted_scopes: boolean
    callback: (data: Token) => void
    error_callback: () => void
  }): { requestAccessToken: () => void }
}
function oauth() {
  return (window as Window & { google?: { accounts: { oauth2: Identity } } }).google?.accounts.oauth2
}
export function prepare() {
  if (oauth()) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = () => (oauth() ? resolve() : reject())
    script.onerror = () => reject()
    document.head.appendChild(script)
  })
}
export async function authorize() {
  const gis = oauth()
  if (!gis || !clientId) throw Error('Google sign-in is unavailable.')
  const info = await new Promise<Token>((resolve, reject) => {
    const cancel = () => reject(Error('Google sign-in stopped. Allow pop-ups and try again.'))
    gis
      .initTokenClient({
        client_id: clientId,
        scope: 'openid email ' + appScope,
        include_granted_scopes: false,
        prompt: 'select_account',
        callback: (token) => (token.access_token ? resolve(token) : cancel()),
        error_callback: cancel,
      })
      .requestAccessToken()
  })
  const drive = new Drive(info.access_token!, Date.now() + Number(info.expires_in) * 1000)
  const { sub, email, email_verified } = await drive.profile()
  if (!sub || !email || !email_verified) throw Error('Choose a Google account with a verified email.')
  return { drive, sub: String(sub), email: String(email) }
}
export type DriveFile = { id: string; name: string; modifiedTime: string }
export class Drive {
  private token: string
  expires: number
  constructor(token: string, expires: number) {
    this.token = token
    this.expires = expires
  }
  private async request(url: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers)
    headers.set('Authorization', 'Bearer ' + this.token)
    const response = await fetch(url, {
      ...init,
      headers,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    })
    if (response.status === 401) throw Error('Reconnect Google to continue syncing.')
    if (response.status === 403)
      throw Error('Google Drive access was denied. Check the Drive permission and available space.')
    if (!response.ok) throw Error('Google Drive is unavailable. Please try again.')
    return response
  }
  async profile() {
    return (await this.request('https://openidconnect.googleapis.com/v1/userinfo')).json()
  }
  async files() {
    const files: DriveFile[] = []
    const query = new URLSearchParams({
      spaces: 'appDataFolder',
      fields: 'nextPageToken,files(id,name,modifiedTime)',
      q: "trashed = false and (name = '" + courseName + "' or name contains '" + prefix + "')",
      pageSize: '100',
      orderBy: 'modifiedTime desc',
    })
    for (;;) {
      const page = await (await this.request(api + '?' + query)).json()
      files.push(...page.files)
      if (!page.nextPageToken) return files
      query.set('pageToken', page.nextPageToken)
    }
  }
  async read(file: DriveFile) {
    return (await this.request(api + '/' + encodeURIComponent(file.id) + '?alt=media')).text()
  }
  async save(name: string, text: string, file?: DriveFile): Promise<DriveFile> {
    const fields = '&fields=id,name,modifiedTime'
    if (file) {
      return (
        await this.request(upload + '/' + encodeURIComponent(file.id) + '?uploadType=media' + fields, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: text,
        })
      ).json()
    }
    const boundary = 'arabic_' + crypto.randomUUID()
    const metadata = { name, parents: ['appDataFolder'], mimeType: 'application/json' }
    const part = (data: string) =>
      '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + data + '\r\n'
    return (
      await this.request(upload + '?uploadType=multipart' + fields, {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
        body: part(JSON.stringify(metadata)) + part(text) + '--' + boundary + '--\r\n',
      })
    ).json()
  }
}
