import { GoogleOAuthProvider } from '@react-oauth/google'
import { Outlet } from 'react-router-dom'
import { GOOGLE_CLIENT_ID } from '../../config/googleAuth'

export default function GoogleAuthLayout() {
  if (!GOOGLE_CLIENT_ID) return <Outlet />

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <Outlet />
    </GoogleOAuthProvider>
  )
}
