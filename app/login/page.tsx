import { LoginForm } from '@/components/LoginForm'
import { getOidcConfig } from '@/lib/oidc'

type Props = {
  searchParams: Promise<{ error?: string | string[] }>
}

export default async function LoginPage({ searchParams }: Props) {
  const { error } = await searchParams

  return (
    <LoginForm
      oidcName={getOidcConfig()?.name ?? null}
      errorCode={typeof error === 'string' ? error : null}
    />
  )
}
