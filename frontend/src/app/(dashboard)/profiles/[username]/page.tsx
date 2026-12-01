import { ProfileDetailView } from "./components"

type ProfileDetailPageProps = {
  params: Promise<{ username: string }>
}

export default async function ProfileDetailPage({ params }: ProfileDetailPageProps) {
  const { username } = await params
  return <ProfileDetailView username={username} />
}
