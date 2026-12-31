import { LoginForm } from '@/components/LoginForm'

/**
 * Password login for the time the OpenID Connect provider is down. The normal
 * login page does not link here; the address is documented in the README.
 */
export default function EmergencyLoginPage() {
  return <LoginForm oidcName={null} errorCode={null} emergency />
}
